import { ApiError, Database, handleOf, publicBot, clean, type Env, type Body } from './data.ts';
import { faqs, businessDraft } from './gemini.ts';
import { connection, profile, webhook, setup } from './telegram.ts';
import { inbox } from './leads.ts';

async function read(req: Request): Promise<Body> {
  if (!req.body) return {};
  if (!req.headers.get('content-type')?.includes('application/json'))
    throw new ApiError(415, 'Use JSON.');
  const reader = req.body.getReader(),
    decoder = new TextDecoder();
  let length = 0,
    text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 2097152) throw new ApiError(413, 'Request too large.');
    text += decoder.decode(value, { stream: true });
  }
  try {
    const body = JSON.parse(text + decoder.decode());
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {}
  throw new ApiError(400, 'Invalid JSON.');
}

async function route(request: Request, env: Env) {
  const url = new URL(request.url),
    path = url.pathname.slice(4).replace(/\/$/, ''),
    method = request.method;
  if (path === '/health' && method === 'GET')
    return { ok: true, status: 'active', runtime: 'cloudflare-pages' };
  const db = new Database(env);
  if (path === '/supabase/health' && method === 'GET') {
    await Promise.all(
      [
        'businesses?select=user_id,service_items',
        'bots?select=telegram_owner_id',
        'faqs?select=client_id',
        'query_logs?select=id',
        'lead_settings?select=enabled',
        'leads?select=id',
        'botcraft_state?select=key',
      ].map((q) => db.rest(q + '&limit=0')),
    );
    await db.state('get', 'health');
    return { ok: true, needsMigration: false };
  }
  const hook = path.match(/^\/telegram\/(?:manager-webhook|bot-webhook\/([\w]+))$/);
  if (hook && method === 'POST') {
    await webhook(env, db, request, await read(request), hook[1] ? handleOf(hook[1]) : undefined);
    return { ok: true };
  }
  const uid = await db.user(request);
  const body = await read(request);
  if (path === '/generate-faqs' && method === 'POST') return faqs(env, body);
  if (path === '/autofetch-business' && method === 'POST') return businessDraft(env, body);
  if (path === '/bots' && method === 'GET')
    return { storageMode: 'supabase', bots: (await db.bots(uid)).map(publicBot) };
  if (path === '/bots/sync' && method === 'POST') {
    const synced = await db.sync(uid, body.businesses ?? (body.business ? [body.business] : []));
    return { ok: true, synced, storageMode: 'supabase' };
  }
  const scoped = path.match(/^\/bots\/([\w@]+)\/(leads|query-log)$/);
  if (scoped) {
    const bot = await db.bot(handleOf(scoped[1]), uid);
    if (scoped[2] === 'leads') return inbox(db, bot, method, body);
    if (method === 'POST') {
      const query = clean(body.query);
      if (!query) throw new ApiError(400, 'Enter a question.');
      const match = body.matchedFaqId
        ? bot.faqs.find((f) => f.id === body.matchedFaqId || f.clientId === body.matchedFaqId)
        : null;
      const score = Math.min(1, Math.max(0, Number(body.score) || 0));
      return { ok: true, ...(await db.event(bot, query, match ?? null, score, 'simulator')) };
    }
  }
  const handle = body.handle || url.searchParams.get('handle');
  if (path === '/telegram/setup' && method === 'POST') return { managerUsername: await setup(env, db) };
  if (path === '/telegram/status' && method === 'GET') {
    const configured = !!(
      env.APP_URL &&
      env.TELEGRAM_MANAGER_BOT_TOKEN &&
      !env.TELEGRAM_MANAGER_BOT_TOKEN.startsWith('MY_')
    );
    const bots = await db.bots(uid, handle ? handleOf(handle) : undefined);
    const connectedBots = bots.filter((b) => b.connected).map((b) => b.botHandle);
    return {
      configured,
      managerUsername: env.VITE_TELEGRAM_MANAGER_BOT_USERNAME?.replace(/^@/, ''),
      mode: configured ? 'webhook' : 'unconfigured',
      storageMode: 'supabase',
      connectedBots,
      connected: configured && !!connectedBots.length,
      hasFaqSync: !!bots.length,
    };
  }
  if (path === '/telegram/connect-bot' && method === 'POST') {
    const username = handleOf(handle);
    if (body.business) await db.sync(uid, [{ ...body.business, botHandle: username }]);
    return connection(env, db, await db.bot(username, uid));
  }
  if (
    (path === '/telegram/bot-profile' && ['GET', 'POST'].includes(method)) ||
    (path === '/telegram/bot-photo' && ['POST', 'DELETE'].includes(method))
  ) {
    return profile(env, await db.bot(handleOf(handle), uid), path.endsWith('photo'), method, body);
  }
  throw new ApiError(404, 'Unknown API route.');
}

export async function respond(request: Request, env: Env) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  try {
    return Response.json(await route(request, env), { headers });
  } catch (err) {
    const error =
      err instanceof ApiError ? err : new ApiError(502, 'Service unavailable. Please retry.');
    return Response.json({ ok: false, error: error.message }, { status: error.status, headers });
  }
}
