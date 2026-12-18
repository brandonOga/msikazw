import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';

// Marketplace-wide settings admins change in the dashboard. Kept in the one-row
// Supabase table `site_settings`, or in this browser when Supabase is not set up.

export interface SiteSettings {
  /** Shop pages show a "back soon" notice to everyone except admins. */
  maintenance: boolean;
  /** New seller applications are approved straight away (done by the database). */
  autoApproveSellers: boolean;
  /** Days after dispatch before payment is released to the seller if the buyer neither confirms nor disputes. */
  autoReleaseDays: number;
  /** Percentage added to each order at checkout. */
  platformFeePct: number;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  maintenance: false,
  autoApproveSellers: false,
  autoReleaseDays: 3,
  platformFeePct: 2,
};

const LOCAL_KEY = 'msika_settings';

function readLocal(): SiteSettings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_KEY) : null;
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}

let cache: SiteSettings = isSupabaseConfigured ? DEFAULT_SETTINGS : readLocal();
let loading: Promise<void> | null = null;
const listeners = new Set<(s: SiteSettings) => void>();

function publish(next: SiteSettings) {
  cache = next;
  listeners.forEach(fn => fn(cache));
}

function ensureLoaded() {
  if (!isSupabaseConfigured) return;
  if (!loading) {
    loading = (async () => {
      const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
      if (error) { console.warn('[settings] using defaults:', error.message); return; }
      if (data) publish({
        maintenance: !!data.maintenance,
        autoApproveSellers: !!data.auto_approve_sellers,
        autoReleaseDays: Number(data.auto_release_days) || DEFAULT_SETTINGS.autoReleaseDays,
        platformFeePct: data.platform_fee_pct == null ? DEFAULT_SETTINGS.platformFeePct : Number(data.platform_fee_pct),
      });
    })();
  }
}

/** Returns an error message, or null when saved. */
export async function saveSiteSettings(next: SiteSettings): Promise<string | null> {
  if (!isSupabaseConfigured) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
    publish(next);
    return null;
  }
  const { error } = await supabase.from('site_settings').upsert({
    id: 1,
    maintenance: next.maintenance,
    auto_approve_sellers: next.autoApproveSellers,
    auto_release_days: next.autoReleaseDays,
    platform_fee_pct: next.platformFeePct,
  });
  if (error) return error.message;
  publish(next);
  return null;
}

export function useSiteSettings(): SiteSettings {
  const [s, setS] = useState(cache);
  useEffect(() => {
    listeners.add(setS);
    setS(cache);
    ensureLoaded();
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

/** "2%" or "2.5%". */
export const feeLabel = (pct: number) => `${Number(pct.toFixed(2))}%`;
