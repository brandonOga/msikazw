import { createClient } from '@supabase/supabase-js';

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

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export const isSupabaseConfigured =
  !!supabaseUrl && supabaseUrl !== 'https://placeholder.supabase.co';
