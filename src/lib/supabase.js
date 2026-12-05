import { createClient } from '@supabase/supabase-js';
import { isRecoveryEntry, RECOVERY_ORIGIN } from './passwordRecovery.js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://khrjbdtlaojpgcbupyyk.supabase.co';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_4agsXoGyhgqZtj-qR-ocpA_b6DAywdC';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: typeof window !== 'undefined' && !isRecoveryEntry(window.location)
      }
    })
  : null;

// Recovery credentials stay in memory and never enter the shop's session storage.
export function getRecoveryClient() {
  if (!isSupabaseConfigured || typeof window === 'undefined' ||
      window.location.origin !== RECOVERY_ORIGIN) return null;
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      storageKey: 'nexora-password-recovery',
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export async function getEnabledSocialProviders(signal) {
  if (!isSupabaseConfigured) return [];
  const endpoint = new URL('/auth/v1/settings', supabaseUrl);
  const response = await fetch(endpoint, { headers: { apikey: supabasePublishableKey }, signal });
  if (!response.ok) return [];
  const { external = {} } = await response.json();
  return ['google', 'facebook', 'apple'].filter(provider => external?.[provider] === true);
}
