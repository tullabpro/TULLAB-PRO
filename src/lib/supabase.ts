import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const EXTRA_API_PATH_PATTERN = /\/(rest|auth|storage|functions|realtime)\/v\d+\/?$/i;

/**
 * Ensures we always pass the clean Supabase Project URL origin (e.g. https://<ref>.supabase.co)
 * to createClient(), even if an environment variable accidentally includes /rest/v1/ or /auth/v1/.
 */
export function normalizeSupabaseProjectUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname === 'supabase.com' || parsed.hostname.endsWith('.supabase.com')) {
      // Reject dashboard URLs instead of project API URLs
      return null;
    }
    if (import.meta.env.DEV && EXTRA_API_PATH_PATTERN.test(parsed.pathname)) {
      console.warn(
        '[TULLAB PRO Supabase] VITE_SUPABASE_URL included an extra API path and was normalized to the Project URL origin:',
        parsed.origin
      );
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabaseUrl = normalizeSupabaseProjectUrl(rawSupabaseUrl);
const supabaseAnonKey = rawSupabaseAnonKey?.trim() || null;

// Guard against accidentally putting a secret/service_role key in the frontend env var
const isPublishableKey = Boolean(
  supabaseAnonKey &&
    supabaseAnonKey.length > 20 &&
    !supabaseAnonKey.startsWith('sb_secret_')
);

export const supabaseProjectOrigin = supabaseUrl;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey && isPublishableKey);

if (import.meta.env.DEV) {
  if (!isSupabaseConfigured) {
    console.warn('[TULLAB PRO Supabase] Client not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.', {
      hasValidUrl: Boolean(supabaseUrl),
      hasPublishableKey: isPublishableKey,
    });
  } else {
    console.info('[TULLAB PRO Supabase] Client initialized with Project URL:', supabaseUrl);
  }
}

// Single shared Supabase client instance (never uses service_role key in browser).
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
