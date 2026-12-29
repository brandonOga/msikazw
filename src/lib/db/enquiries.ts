import { supabase, isSupabaseConfigured } from '../supabase';

// Messages people send from the Contact page. Admins answer them from the
// dashboard. Kept in the Supabase `enquiries` table, or in this browser when
// Supabase is not set up.

export type EnquiryStatus = 'new' | 'open' | 'closed';

export const ENQUIRY_TOPICS = [
  'An order',
  'Selling on Msika',
  'Payments',
  'Partnerships',
  'Something else',
] as const;

export interface Enquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: EnquiryStatus;
  /** Private note for the team, never shown to the customer. */
  note: string;
  createdAt: string;
}

export type NewEnquiry = Pick<Enquiry, 'name' | 'email' | 'phone' | 'topic' | 'message'>;

const LOCAL_KEY = 'msika_enquiries';

function readLocal(): Enquiry[] {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as Enquiry[]; } catch { return []; }
}
const writeLocal = (list: Enquiry[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify(list));

const fromRow = (r: Record<string, unknown>): Enquiry => ({
  id: r.id as string,
  name: (r.name as string) || '',
  email: (r.email as string) || '',
  phone: (r.phone as string) || '',
  topic: (r.topic as string) || '',
  message: (r.message as string) || '',
  status: (r.status as EnquiryStatus) || 'new',
  note: (r.note as string) || '',
  createdAt: r.created_at as string,
});

/** Returns an error message, or null when the message was sent. */
export async function submitEnquiry(e: NewEnquiry): Promise<string | null> {
  if (!isSupabaseConfigured) {
    const item: Enquiry = { ...e, id: `enq-${Date.now().toString(36)}`, status: 'new', note: '', createdAt: new Date().toISOString() };
    writeLocal([item, ...readLocal()]);
    return null;
  }
  // No .select(): visitors may add a message but never read any back
  const { error } = await supabase.from('enquiries').insert({
    name: e.name, email: e.email, phone: e.phone || null, topic: e.topic, message: e.message,
  });
  return error ? error.message : null;
}

export async function fetchEnquiries(): Promise<Enquiry[]> {
  if (!isSupabaseConfigured) {
    // The first time, start from the sample messages in local/seed.ts
    if (localStorage.getItem(LOCAL_KEY) === null) {
      const { loadLocalAdmin } = await import('../localSeed');
      const { enquiries } = await loadLocalAdmin();
      if (enquiries.length) writeLocal(enquiries);
    }
    return readLocal();
  }
  const { data, error } = await supabase.from('enquiries').select('*').order('created_at', { ascending: false });
  if (error) { console.error('[enquiries] fetch:', error.message); return []; }
  return (data || []).map(fromRow);
}

export async function updateEnquiry(id: string, changes: Partial<Pick<Enquiry, 'status' | 'note'>>): Promise<string | null> {
  if (!isSupabaseConfigured) {
    writeLocal(readLocal().map(e => e.id === id ? { ...e, ...changes } : e));
    return null;
  }
  const { error } = await supabase.from('enquiries').update(changes).eq('id', id);
  return error ? error.message : null;
}

export async function deleteEnquiry(id: string): Promise<string | null> {
  if (!isSupabaseConfigured) {
    writeLocal(readLocal().filter(e => e.id !== id));
    return null;
  }
  const { error } = await supabase.from('enquiries').delete().eq('id', id);
  return error ? error.message : null;
}
