// Read-only checks. Never start the bot, modify webhooks or print key-bearing URLs.
import dotenv from 'dotenv';
import { respond } from '../edge/api.ts';
dotenv.config({ path: ['.dev.vars', '.env.local', '.env'], quiet: true });

const env = process.env;
async function check(name, keys, run) {
  const missing = keys.filter((k) => !env[k]?.trim() || /^(MY_|.*YOUR_PROJECT_REF)/.test(env[k]));
  if (missing.length) {
    console.log(name, 'SKIPPED — missing', missing.join(', '));
    process.exitCode = 1;
    return;
  }
  try {
    const result = await run();
    console.log(name, result);
    if (!result.startsWith('PASS')) process.exitCode = 1;
  } catch {
    console.log(name, 'FAILED — request failed or timed out');
    process.exitCode = 1;
  }
}
async function request(url, headers = {}) {
  return fetch(url, { headers, signal: AbortSignal.timeout(8000), redirect: 'error' });
}
await check('Telegram', ['TELEGRAM_MANAGER_BOT_TOKEN'], async () => {
  const response = await request(
    'https://api.telegram.org/bot' + env.TELEGRAM_MANAGER_BOT_TOKEN + '/getMe',
  );
  if (!response.ok) return 'FAILED — getMe HTTP ' + response.status;
  const { result } = await response.json();
  if (!result?.can_manage_bots) return 'FAILED — check bot management permission in BotFather';
  const expected = env.VITE_TELEGRAM_MANAGER_BOT_USERNAME?.replace(/^@/, '').toLowerCase();
  if (expected && expected !== result.username?.toLowerCase())
    return 'FAILED — manager username mismatch';
  return 'PASS — manager identity and permission';
});
await check('Gemini', ['GEMINI_API_KEY'], async () => {
  const response = await request(
    'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(env.GEMINI_MODEL || 'gemini-3.1-flash-lite'),
    { 'x-goog-api-key': env.GEMINI_API_KEY },
  );
  return response.ok
    ? 'PASS — model metadata accessible'
    : 'FAILED — model lookup HTTP ' + response.status;
});
await check(
  'Supabase',
  ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
  async () => {
    const url = new URL(env.SUPABASE_URL).origin;
    if (!url.startsWith('https://') || url !== new URL(env.VITE_SUPABASE_URL).origin)
      return 'FAILED — check project URLs';
    const result = await respond(new Request('https://local.invalid/api/supabase/health'), env);
    if (!result.ok) return 'FAILED — check service key and schema';
    const auth = await request(url + '/auth/v1/settings', { apikey: env.VITE_SUPABASE_ANON_KEY });
    return auth.ok ? 'PASS — Auth settings and database health' : 'FAILED — Auth HTTP ' + auth.status;
  },
);
await check(
  'Google Maps',
  ['VITE_GOOGLE_MAPS_API_KEY'],
  async () =>
    'BROWSER CHECK REQUIRED — on the allowed website origin, search for a place in onboarding and confirm address autofill.',
);
