import {
  ApiError,
  clean,
  handleOf,
  nonce,
  type Body,
  type Bot,
  type Database,
  type Env,
} from './data.ts';
import { callbackFlow, type Send } from './leads.ts';
import { matchFaqByCosine } from '../src/lib/matcher.ts';

async function telegram(token: string, method: string, params: Body | FormData = {}) {
  const form = params instanceof FormData;
  const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: form ? {} : { 'Content-Type': 'application/json' },
    body: form ? params : JSON.stringify(params),
    redirect: 'error',
  });
  const result = (await response.json()) as Body;
  if (!result.ok)
    throw new ApiError(
      502,
      'Telegram could not complete ' + method + '. Check bot permissions and configuration.',
    );
  return result.result;
}
export async function webhookSecret(token: string, scope: string) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    bytes.encode(token),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(scope))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
function origin(env: Env) {
  const url = env.APP_URL?.replace(/\/$/, '') || '';
  if (!/^https:\/\/[\w.-]+$/.test(url))
    throw new ApiError(503, 'Set APP_URL to the public HTTPS Pages origin.');
  return url;
}
function manager(env: Env) {
  if (!env.TELEGRAM_MANAGER_BOT_TOKEN || env.TELEGRAM_MANAGER_BOT_TOKEN.startsWith('MY_'))
    throw new ApiError(503, 'Set TELEGRAM_MANAGER_BOT_TOKEN on Pages.');
  return env.TELEGRAM_MANAGER_BOT_TOKEN;
}
async function install(env: Env, token: string, handle?: string) {
  const path = handle ? 'bot-webhook/' + handle : 'manager-webhook';
  await telegram(token, 'setWebhook', {
    url: origin(env) + '/api/telegram/' + path,
    secret_token: await webhookSecret(manager(env), handle ? 'bot:' + handle : 'manager'),
    allowed_updates: handle ? ['message', 'callback_query'] : ['managed_bot', 'message'],
  });
}
export async function setup(env: Env, db: Database, force = false) {
  const token = manager(env);
  const key = 'manager:' + (await webhookSecret(token, origin(env)));
  const cached = force ? null : await db.state('get', key);
  if (cached) return cached.username;
  const me = await telegram(token, 'getMe');
  if (!me.can_manage_bots) throw new ApiError(409, 'Enable bot management on the manager in BotFather.');
  await install(env, token);
  await db.state('put', key, { username: me.username }, 3600);
  return me.username;
}
async function child(env: Env, id: number) {
  const result = await telegram(manager(env), 'getManagedBotToken', { user_id: id });
  if (typeof result !== 'string' || !result)
    throw new ApiError(502, 'Telegram did not supply a managed bot token.');
  return result;
}
async function register(env: Env, db: Database, b: Bot, id: number, owner: number | null) {
  const token = await child(env, id);
  const me = await telegram(token, 'getMe');
  if (me.id !== id || handleOf(me.username) !== b.botHandle)
    throw new ApiError(409, 'Telegram bot identity changed. Verify the username.');
  await install(env, token, b.botHandle);
  await db.rest('bots?id=eq.' + b.rowId, 'PATCH', {
    telegram_bot_id: id,
    telegram_owner_id: owner,
    webhook_registered: true,
    status: 'active',
    webhook_endpoint: b.webhookEndpoint,
  });
}
export async function connection(env: Env, db: Database, b: Bot) {
  const managerUsername = await setup(env, db, true);
  const status = { configured: true, mode: 'webhook', managerUsername, handle: b.botHandle };
  if (b.telegramId) {
    await register(env, db, b, b.telegramId, b.telegramOwner);
    return { ...status, connected: true };
  }
  const id = nonce();
  await db.state('put', 'claim:' + id, { handle: b.botHandle, row: b.rowId, owner: b.owner });
  return {
    ...status,
    connected: false,
    claimUrl: 'https://t.me/' + managerUsername + '?start=claim_' + id,
    reason:
      'After creating this bot, open the verification link and tap Start with the Telegram account that created it.',
  };
}
async function managerUpdate(env: Env, db: Database, update: Body) {
  const managed = update.managed_bot;
  if (managed?.bot?.username && managed.bot.id && managed.user?.id) {
    const handle = handleOf(managed.bot.username);
    const [bot] = await db.bots(undefined, handle);
    const id = managed.bot.id,
      owner = managed.user.id;
    if (bot?.telegramId === id && bot.telegramOwner === owner) {
      await register(env, db, bot, id, owner);
      return;
    }
    if (bot?.telegramId) {
      await db.rest('bots?id=eq.' + bot.rowId, 'PATCH', {
        telegram_bot_id: null,
        telegram_owner_id: null,
        webhook_registered: false,
        status: 'pending',
      });
    }
    await db.state('put', 'managed:' + handle, { id, owner }, 86400);
    return;
  }
  const msg = update.message,
    proof = msg?.text?.match(/^\/start claim_([a-f0-9]{32})$/);
  if (!proof || msg.chat?.type !== 'private' || msg.chat.id !== msg.from?.id) return;
  const key = 'claim:' + proof[1],
    claim = await db.state('get', key);
  const pending = claim && (await db.state('get', 'managed:' + claim.handle));
  let text =
    'Verification unavailable. Create the bot first, then verify with its creator account using a fresh link.';
  if (pending?.owner === msg.from.id) {
    const b = await db.bot(claim.handle, claim.owner);
    if (b.rowId === claim.row && !b.telegramId && (await db.state('take', key))) {
      await register(env, db, b, pending.id, pending.owner);
      await db.state('take', 'managed:' + claim.handle, pending);
      text = 'Connected @' + claim.handle + '. Return to BotCraft.';
    }
  }
  await telegram(manager(env), 'sendMessage', { chat_id: msg.chat.id, text });
}

async function customer(env: Env, db: Database, b: Bot, update: Body) {
  const cb = update.callback_query,
    msg = update.message,
    chat = cb?.message?.chat ?? msg?.chat;
  if (!chat?.id || !b.telegramId || !b.registered) return;
  const token = await child(env, b.telegramId);
  const send: Send = (id, text, reply_markup) =>
    telegram(token, 'sendMessage', { chat_id: id, text, reply_markup });
  if (cb) await telegram(token, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
  if (!b.botActive) {
    await send(chat.id, 'Replies are paused for ' + b.name + '.');
    return;
  }
  const mode = await callbackFlow(db, b, update, send);
  if (mode === 'handled') return;
  const text = clean(msg?.text, 4096);
  if (!cb && !text) return;
  if (!cb && /^\+?[\d ()-]{6,}$/.test(text)) {
    await send(chat.id, 'No contact saved. Please ask a question without personal details.');
    return;
  }
  const menu = b.faqs
    .slice(0, 25)
    .map((f, i) => [{ text: f.question.slice(0, 56), callback_data: 'faq:' + i }]);
  const keyboard = (answer: boolean) => ({
    inline_keyboard: [
      ...(answer ? [[{ text: 'View All FAQs', callback_data: 'menu' }]] : menu),
      ...(mode === 'offer' ? [[{ text: 'Request a callback', callback_data: 'lead' }]] : []),
    ],
  });
  if (cb?.data === 'menu' || /^\/(start|help|menu)(\s|@|$)|^(hi|hey|hello|namaste)[!. ]*$/i.test(text)) {
    await send(
      chat.id,
      b.welcomeMessage || 'Welcome to ' + b.name + '! Ask a question below.',
      keyboard(false),
    );
    return;
  }
  const selected = cb?.data?.match(/^faq:(\d+)$/);
  const match = selected
    ? { faq: b.faqs[Number(selected[1])] ?? null, score: 1 }
    : matchFaqByCosine(text, b.faqs);
  const faq = match.faq;
  if (cb && !faq) return;
  await db.event(b, cb ? faq!.question : text, faq, match.score, cb ? 'button' : 'telegram');
  await send(
    chat.id,
    faq
      ? faq.question + '\n\n' + faq.answer
      : "I couldn't match that question. Try another question." +
          (b.phone ? ' Call ' + b.phone + '.' : ''),
    keyboard(!!faq),
  );
}
export async function webhook(env: Env, db: Database, req: Request, update: Body, handle?: string) {
  const scope = handle ? 'bot:' + handle : 'manager';
  const expected = await webhookSecret(manager(env), scope);
  if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== expected)
    throw new ApiError(401, 'Invalid Telegram webhook.');
  if (!Number.isSafeInteger(update.update_id)) throw new ApiError(400, 'Missing update ID.');
  const key = 'update:' + scope + ':' + update.update_id;
  if (!(await db.state('claim', key, { received: true }, 86400))) return;
  try {
    if (handle) {
      const [b] = await db.bots(undefined, handle);
      if (b) await customer(env, db, b, update);
    } else await managerUpdate(env, db, update);
  } catch (err) {
    await db.state('take', key);
    throw err;
  }
}

export async function profile(env: Env, b: Bot, photo: boolean, method: string, body: Body) {
  if (!b.telegramId || !b.connected) {
    if (method === 'GET')
      return { connected: false, handle: b.botHandle, reason: 'Verify this bot in Telegram first.' };
    throw new ApiError(409, 'Verify this bot first.');
  }
  const token = await child(env, b.telegramId);
  if (photo) {
    if (method === 'DELETE') await telegram(token, 'removeMyProfilePhoto');
    else {
      const match = /^data:image\/jpeg;base64,([a-zA-Z0-9+/=]+)$/.exec(body.photoDataUrl || '');
      if (!match) throw new ApiError(400, 'Select a JPEG photo.');
      let bytes: Uint8Array<ArrayBuffer>;
      try {
        bytes = Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0));
      } catch {
        throw new ApiError(400, 'Invalid photo.');
      }
      if (
        bytes.length < 100 ||
        bytes.length > 1500000 ||
        bytes[0] !== 255 ||
        bytes[1] !== 216 ||
        bytes[2] !== 255
      )
        throw new ApiError(400, 'Invalid JPEG or file larger than 1.5 MB.');
      const form = new FormData();
      form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
      form.append('avatar', new Blob([bytes], { type: 'image/jpeg' }), 'profile.jpg');
      await telegram(token, 'setMyProfilePhoto', form);
    }
    return { ok: true };
  }
  if (method === 'GET') {
    const [name, about, desc, commands] = await Promise.all(
      ['getMyName', 'getMyShortDescription', 'getMyDescription', 'getMyCommands'].map((m) =>
        telegram(token, m),
      ),
    );
    return {
      connected: true,
      handle: b.botHandle,
      name: name.name,
      shortDescription: about.short_description,
      description: desc.description,
      commands,
    };
  }
  const updated: string[] = [];
  for (const [field, method, key, n] of [
    ['name', 'setMyName', 'name', 64],
    ['shortDescription', 'setMyShortDescription', 'short_description', 120],
    ['description', 'setMyDescription', 'description', 512],
  ] as const) {
    if (typeof body[field] === 'string') {
      await telegram(token, method, { [key]: clean(body[field], n) });
      updated.push(field);
    }
  }
  if (Array.isArray(body.commands)) {
    const commands = body.commands
      .slice(0, 10)
      .map((c: Body) => ({
        command: clean(c.command).replace(/^\//, '').toLowerCase(),
        description: clean(c.description, 256),
      }))
      .filter((c: Body) => /^[a-z0-9_]{1,32}$/.test(c.command) && c.description);
    await telegram(token, 'setMyCommands', { commands });
    updated.push('commands');
  }
  return { ok: true, updated, errors: [] };
}
