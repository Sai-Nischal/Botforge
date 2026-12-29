import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { onRequest } from '../functions/api/[[path]].js';
import { webhookSecret } from '../edge/telegram.ts';

const db = new PGlite();
const schema = readFileSync('supabase/schema.sql', 'utf8');
const owner = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
  other = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const env = {
  SUPABASE_URL: 'https://test.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'test',
  APP_URL: 'https://site.invalid',
  TELEGRAM_MANAGER_BOT_TOKEN: 'test-manager',
};
const messages = [],
  hooks = [];
const sql = async (text, args = []) => (await db.query(text, args)).rows;
const original = globalThis.fetch;
let apiFailure;
before(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select null::uuid$$;
  insert into auth.users values ('${owner}'),('${other}');`);
  await db.exec(schema);
  await db.exec('set role service_role');
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url),
      path = u.pathname;
    if (u.hostname === 'api.telegram.org') {
      const method = path.split('/').pop();
      const data = init.body instanceof FormData ? {} : JSON.parse(init.body);
      if (method === 'sendMessage') messages.push(data);
      if (method === 'setWebhook') hooks.push(data);
      const result = {
        getMe: path.includes('test-manager')
          ? { can_manage_bots: true, username: 'managerbot' }
          : { id: 92, username: 'samplebot' },
        getManagedBotToken: 'test-child',
        setWebhook: true,
        sendMessage: true,
        answerCallbackQuery: true,
        getMyName: { name: 'Sample' },
        getMyDescription: { description: 'Hello' },
        getMyShortDescription: { short_description: 'Welcome' },
        getMyCommands: [],
        setMyName: true,
        setMyProfilePhoto: true,
        removeMyProfilePhoto: true,
      }[method];
      return Response.json({ ok: !!result, result });
    }
    if (u.hostname === 'generativelanguage.googleapis.com') {
      const answer = {
        welcomeMessage: 'Hi',
        faqs: Array.from({ length: 12 }, (_, i) => ({ question: 'Q' + i, answer: 'A' + i })),
      };
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
    }
    assert.equal(u.hostname, 'test.invalid');
    if (path === '/auth/v1/user')
      return Response.json({ id: init.headers.Authorization === 'Bearer owner' ? owner : other });
    const body = init.body ? JSON.parse(init.body) : null;
    const params = u.searchParams;
    const pathEnd = path.split('/').pop();
    const filter = (k) => params.get(k)?.slice(3);
    try {
      if (params.get('limit') === '0') return Response.json([]);
      if (path.includes('/rpc/')) {
        const statement = {
          bc_sync: 'select bc_sync($1,$2::jsonb) as result',
          bc_event: 'select bc_event($1,$2,$3,$4,$5) as result',
          bc_state: 'select bc_state($1,$2,$3::jsonb,$4) as result',
        }[pathEnd];
        const args = Object.values(body).map((v) =>
          v && typeof v === 'object' ? JSON.stringify(v) : v,
        );
        const [row] = await sql(statement, args);
        return Response.json(row.result);
      }
      if (pathEnd === 'bots' && init.method === 'GET') {
        const rows = await sql(
          `select b.*,to_jsonb(p)||jsonb_build_object(
          'faqs',coalesce((select jsonb_agg(f order by order_index) from faqs f where f.business_id=p.id),'[]'),
          'query_logs',coalesce((select jsonb_agg(q) from query_logs q where q.business_id=p.id),'[]')) as businesses
          from bots b join businesses p on p.id=b.business_id
          where ($1::uuid is null or p.user_id=$1) and ($2::text is null or b.username=$2)`,
          [filter('businesses.user_id') ?? null, filter('username') ?? null],
        );
        return Response.json(
          rows.map((r) => ({
            ...r,
            telegram_bot_id: Number(r.telegram_bot_id) || null,
            telegram_owner_id: Number(r.telegram_owner_id) || null,
          })),
        );
      }
      if (pathEnd === 'bots' && init.method === 'PATCH') {
        await sql(
          'update bots set telegram_bot_id=$1,telegram_owner_id=$2,webhook_registered=$3 where id=$4',
          [body.telegram_bot_id, body.telegram_owner_id, body.webhook_registered, filter('id')],
        );
        return Response.json([]);
      }
      if (['lead_settings', 'leads'].includes(pathEnd)) {
        const scope = [filter('bot_id'), filter('owner_id')];
        if (init.method === 'GET')
          return Response.json(
            await sql('select * from ' + pathEnd + ' where bot_id=$1 and owner_id=$2', scope),
          );
        if (init.method === 'POST') {
          const keys = Object.keys(body);
          const update =
            pathEnd === 'lead_settings'
              ? ' on conflict(bot_id,owner_id) do update set ' +
                keys.map((k) => k + '=excluded.' + k).join(',')
              : '';
          return Response.json(
            await sql(
              'insert into ' +
                pathEnd +
                '(' +
                keys.join(',') +
                ') values(' +
                keys.map((_, i) => '$' + (i + 1)).join(',') +
                ')' +
                update +
                ' returning *',
              Object.values(body),
            ),
          );
        }
        const args = [...scope, filter('id')];
        if (init.method === 'PATCH') args.push(body.status);
        return Response.json(
          await sql(
            (init.method === 'DELETE' ? 'delete from leads' : 'update leads set status=$4') +
              ' where bot_id=$1 and owner_id=$2 and id=$3 returning id',
            args,
          ),
        );
      }
      throw Error('Unexpected request ' + path);
    } catch (e) {
      if (e.code !== '42501') apiFailure = e;
      return Response.json({ code: e.code }, { status: 400 });
    }
  };
});
after(async () => {
  globalThis.fetch = original;
  await db.close();
});
async function api(
  path,
  method = 'GET',
  body,
  token = 'owner',
  headers = {},
  bindings = env,
  expected = 200,
) {
  const request = new Request(env.APP_URL + '/api/' + path, {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const response = await onRequest({ env: { ...bindings }, request });
  const data = await response.json();
  if (apiFailure) throw apiFailure;
  assert.equal(response.status, expected, path + ': ' + JSON.stringify(data));
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  return data;
}
let updateId = 0;
async function hook(update, manager = false, id = ++updateId) {
  const secret = await webhookSecret(
    env.TELEGRAM_MANAGER_BOT_TOKEN,
    manager ? 'manager' : 'bot:samplebot',
  );
  return api(
    'telegram/' + (manager ? 'manager-webhook' : 'bot-webhook/samplebot'),
    'POST',
    { update_id: id, ...update },
    null,
    { 'X-Telegram-Bot-Api-Secret-Token': secret },
  );
}
const message = (id, payload) => ({
  message: { chat: { id, type: 'private' }, from: { id, username: 'tester' }, ...payload },
});
const press = (data) =>
  hook({
    callback_query: {
      id: 'click',
      from: { id: 12 },
      message: { chat: { id: 12, type: 'private' } },
      data,
    },
  });
const business = {
  botHandle: 'samplebot',
  name: 'Test shop',
  serviceItems: [{ service: 'Consultation' }],
  faqs: [{ id: 'faq-a', question: 'Hours?', answer: '9 to 5' }],
};
const leadPath = 'bots/samplebot/leads';

test('Cloudflare API fails closed, checks configuration and verifies signed webhooks', async () => {
  assert.equal((await api('health')).runtime, 'cloudflare-pages');
  await api('bots', 'GET', undefined, null, {}, env, 401);
  await api('bots', 'GET', undefined, null, {}, {}, 503);
  await api('telegram/manager-webhook', 'POST', {}, null, {}, env, 401);
  assert.equal((await api('supabase/health')).ok, true);
});
test('FAQ templates and simulated Gemini generation', async () => {
  const draft = await api('generate-faqs', 'POST', business);
  assert.equal(draft.source, 'fallback');
  assert.equal(draft.faqs.length, 12);
  const generated = await api(
    'generate-faqs',
    'POST',
    business,
    'owner',
    {},
    { ...env, GEMINI_API_KEY: 'mock' },
  );
  assert.equal(generated.source, 'ai');
});
test('Atomic sync, scoped access and query counts survive profile edits', async () => {
  await api('bots/sync', 'POST', { business });
  await api('bots/samplebot/query-log', 'POST', { query: 'Hours?', matchedFaqId: 'faq-a', score: 1 });
  await api('bots/sync', 'POST', { business });
  const [b] = (await api('bots')).bots;
  assert.equal(b.faqs[0].hits, 1);
  assert.equal(b.totalQueries30d, 1);
  assert.equal(b.recentQueries[0].query, 'Hours?');
  await api(
    'bots/sync',
    'POST',
    { businesses: [{ ...business, botHandle: 'anotherbot' }, business] },
    'other',
    {},
    env,
    409,
  );
  assert.equal((await api('bots', 'GET', undefined, 'other')).bots.length, 0);
  await api(leadPath, 'GET', undefined, 'other', {}, env, 404);
});
test('Telegram ownership, webhook registration, photo and profile actions', async () => {
  await api('telegram/setup', 'POST');
  assert.equal(hooks[0].url, env.APP_URL + '/api/telegram/manager-webhook');
  await hook({ managed_bot: { user: { id: 15 }, bot: { id: 92, username: 'samplebot' } } }, true);
  const verify = await api('telegram/connect-bot', 'POST', { handle: 'samplebot' });
  const text = '/start ' + new URL(verify.claimUrl).searchParams.get('start');
  await hook(message(17, { text }), true);
  assert.equal((await api('telegram/status?handle=samplebot')).connected, false);
  await hook(message(15, { text }), true);
  assert.equal((await api('telegram/status?handle=samplebot')).connected, true);
  assert.equal(hooks.at(-1).url, env.APP_URL + '/api/telegram/bot-webhook/samplebot');
  assert.equal((await api('telegram/bot-profile?handle=samplebot')).name, 'Sample');
  await api('telegram/bot-profile', 'POST', { handle: 'samplebot', name: 'Updated' });
  await api('telegram/bot-photo', 'POST', {
    handle: 'samplebot',
    photoDataUrl:
      'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, ...Array(100).fill(1)]).toString('base64'),
  });
  await api('telegram/bot-photo?handle=samplebot', 'DELETE');
});
test('Callbacks, deduplication, notification links, status and deletion across independent requests', async () => {
  assert.equal((await api(leadPath)).settings.enabled, false);
  await hook(message(12, { text: '+12025550123' }));
  assert.equal((await api('bots')).bots[0].totalQueries30d, 1);
  await api(leadPath, 'PUT', {
    enabled: true,
    collect_name: true,
    collect_service: true,
    collect_username: false,
  });
  const { url } = await api(leadPath, 'POST', { action: 'link' });
  const text = '/start ' + new URL(url).searchParams.get('start');
  await hook(message(42, { text }));
  await hook(message(43, { text }));
  const question = message(12, { text: 'Hours?' });
  await hook(question, false, 777);
  await hook(question, false, 777);
  assert.equal((await api('bots')).bots[0].totalQueries30d, 2);
  assert.match(messages.at(-1).text, /9 to 5/);
  const contact = { phone_number: '+12025550123', user_id: 12, first_name: 'Sample' };
  const choose = async () => {
    await press('lead');
    await press(messages.at(-1).reply_markup.inline_keyboard[0][0].callback_data);
    assert.ok(messages.at(-1).reply_markup.keyboard[0][0].request_contact);
  };
  await choose();
  await hook(message(12, { text: 'Cancel' }));
  await hook(message(12, { contact }));
  await choose();
  await hook(message(12, { contact: { ...contact, user_id: 44 } }));
  await choose();
  await sql("update botcraft_state set expires_at=now()-interval '1 minute' where key like 'flow:%'");
  await hook(message(12, { contact }));
  assert.equal((await api(leadPath)).leads.length, 0);
  await choose();
  await hook(message(12, { contact }));
  await hook(message(12, { contact }));
  const { leads } = await api(leadPath);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].service, 'Consultation');
  assert.equal(leads[0].username, null);
  const alerts = messages.filter((m) => m.text.startsWith('New callback'));
  assert.equal(alerts.length, 1);
  assert.equal(String(alerts[0].chat_id), '42');
  assert.ok(!alerts[0].text.includes(contact.phone_number));
  for (const status of ['Contacted', 'Converted', 'Closed']) {
    await api(leadPath, 'PATCH', { id: leads[0].id, status });
    assert.equal((await api(leadPath)).leads[0].status, status);
  }
  await api(leadPath, 'DELETE', { id: leads[0].id });
  assert.equal((await api(leadPath)).leads.length, 0);
});
test('Rerunning schema retains existing data and browser roles cannot read private state or change bot ownership', async () => {
  await db.exec('reset role');
  const rows = (await db.exec(schema)).at(-1).rows;
  assert.equal(rows.length, 7);
  assert.ok(rows.every((r) => r.row_security_enabled));
  assert.equal((await sql('select * from businesses')).length, 1);
  for (const role of ['anon', 'authenticated']) {
    await db.exec('reset role;set role ' + role);
    await assert.rejects(sql('select * from botcraft_state'), /permission denied/);
    await assert.rejects(sql('select * from leads'), /permission denied/);
    await assert.rejects(sql('update bots set telegram_bot_id=42'), /permission denied/);
    await assert.rejects(sql("select bc_state('get','test')"), /permission denied/);
  }
});
