import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { currentSlot, type Slot } from './session';

// `npm run dev:seed` (vite --mode offline) never connects, whatever .env says,
// so the local seed data shows and testing can't touch the live database.
const offline = import.meta.env.MODE === 'offline';
const supabaseUrl = offline ? '' : import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = offline ? '' : import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!offline && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
    '[Msika] Supabase env vars not set. Copy .env.example → .env and add your project credentials. ' +
    'App will run in offline/localStorage mode until then.'
  );
}

// One connection per login (see session.ts), each keeping its sign-in under its
// own storage key. The admin one is made the first time an admin page needs it.
const clients: Partial<Record<Slot, SupabaseClient>> = {};

export function supabaseFor(slot: Slot): SupabaseClient {
  return clients[slot] ??= createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseAnonKey || 'placeholder',
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Email links (sign-up, password reset) are for shop accounts
        detectSessionInUrl: slot === 'shop',
        ...(slot === 'admin' && { storageKey: 'msika-admin-auth' }),
      },
    },
  );
}

// Every module imports this one object, so it hands each call to the connection
// for the page it is made from.
export const supabase = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    const client = supabaseFor(currentSlot());
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export const isSupabaseConfigured =
  !!supabaseUrl && supabaseUrl !== 'https://placeholder.supabase.co';
