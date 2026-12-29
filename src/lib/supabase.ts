import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null | undefined;

function cleanEnv(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;

  const rawUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL as string | undefined);
  const anonKey = cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

  if (
    !rawUrl ||
    !anonKey ||
    rawUrl.includes('YOUR_PROJECT_REF') ||
    anonKey === 'MY_SUPABASE_ANON_KEY'
  ) {
    cachedClient = null;
    return null;
  }

  let validOrigin = '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname.includes('supabase.com') && parsed.pathname.includes('/dashboard'))
    ) {
      cachedClient = null;
      return null;
    }
    validOrigin = parsed.origin;
  } catch {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(validOrigin, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}

export function isSupabaseAuthConfigured(): boolean {
  return getSupabaseClient() !== null;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const client = getSupabaseClient();
  if (!client) return {};
  try {
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const { Authorization } = await getAuthHeaders();
  if (Authorization) headers.set('Authorization', Authorization);
  return fetch(url, { ...options, headers });
}
