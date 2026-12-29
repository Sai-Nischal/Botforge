import { ApiError, clean, nonce, type Body, type Bot, type Database } from './data.ts';
import type { Settings, Lead } from '../src/lead-types.ts';

const defaults: Settings = {
  enabled: false,
  collect_service: true,
  collect_name: true,
  collect_username: false,
  notify_chat: null,
};
const scope = (b: Bot) => 'bot_id=eq.' + b.rowId + '&owner_id=eq.' + b.owner;
const prefix = (b: Bot) => 'flow:' + b.rowId + ':' + b.owner + ':';
const alertKey = (b: Bot) => 'alerts:' + b.rowId + ':' + b.owner;
async function settings(db: Database, b: Bot): Promise<Settings> {
  const [row] = await db.rest(
    'lead_settings?' +
      scope(b) +
      '&select=enabled,collect_service,collect_name,collect_username,notify_chat',
  );
  return row ?? defaults;
}
function configure(db: Database, b: Bot, change: Partial<Settings>) {
  return db.rest(
    'lead_settings?on_conflict=bot_id,owner_id',
    'POST',
    { bot_id: b.rowId, owner_id: b.owner, ...change },
    'resolution=merge-duplicates,return=representation',
  );
}
export async function inbox(db: Database, b: Bot, method: string, body: Body) {
  if (method === 'GET') {
    const { notify_chat, ...fields } = await settings(db, b);
    const leads: Lead[] = [];
    const path =
      'leads?' +
      scope(b) +
      '&select=id,name,phone,username,service,status,consent_text,consent_at&order=consent_at.desc,id&limit=500';
    for (;;) {
      const rows = await db.rest(path + '&offset=' + leads.length);
      leads.push(...rows);
      if (rows.length < 500) break;
    }
    return { settings: fields, leads, local: false, linked: !!notify_chat };
  }
  if (method === 'PUT') {
    const { enabled, collect_name, collect_service, collect_username } = body;
    if (![enabled, collect_name, collect_service, collect_username].every((v) => typeof v === 'boolean'))
      throw new ApiError(400, 'Invalid settings.');
    await configure(db, b, { enabled, collect_name, collect_service, collect_username });
    await db.state('clear', prefix(b));
    if (!enabled) await db.state('take', alertKey(b));
  } else if (method === 'POST' && body.action === 'link') {
    if (!b.connected || !b.botActive || !(await settings(db, b)).enabled)
      throw new ApiError(409, 'Enable callbacks on an active, connected bot first.');
    const token = nonce();
    await db.state('put', alertKey(b), { token });
    return { url: 'https://t.me/' + b.botHandle + '?start=alerts_' + token };
  } else if (method === 'POST' && body.action === 'unlink') {
    await db.state('take', alertKey(b));
    await configure(db, b, { notify_chat: null });
  } else if ((method === 'PATCH' || method === 'DELETE') && /^[a-f0-9-]{36}$/i.test(body.id)) {
    if (method === 'PATCH' && !['New', 'Contacted', 'Converted', 'Closed'].includes(body.status))
      throw new ApiError(400, 'Invalid status.');
    const rows = await db.rest(
      'leads?' + scope(b) + '&id=eq.' + body.id,
      method,
      method === 'PATCH' ? { status: body.status } : undefined,
    );
    if (!rows.length) throw new ApiError(404, 'Lead not found.');
  } else throw new ApiError(400, 'Invalid lead request.');
  return { ok: true };
}

export type Send = (id: number | string, text: string, markup?: Body) => Promise<unknown>;
export async function callbackFlow(
  db: Database,
  b: Bot,
  update: Body,
  send: Send,
): Promise<'handled' | 'offer' | 'skip'> {
  const msg = update.message,
    cb = update.callback_query,
    chat = msg?.chat ?? cb?.message?.chat,
    user = msg?.from ?? cb?.from;
  const data = cb?.data || '',
    text = clean(msg?.text, 4096);
  const link = text.match(/^\/start alerts_([a-f0-9]{32})$/);
  const start = data === 'lead' || /^\/callback(@\w+)?$/i.test(text);
  const cancel = text === 'Cancel' || text === '/cancel' || data === 'lead:cancel';
  const action = link || start || cancel || msg?.contact || data.startsWith('lead:');
  if (chat?.type !== 'private' || user?.id !== chat.id) return action ? 'handled' : 'skip';
  const key = prefix(b) + chat.id;
  const reply = (text: string, markup: Body = { remove_keyboard: true }) => send(chat.id, text, markup);
  if (cancel) {
    await db.state('take', key);
    await reply('Request cancelled. No new contact was saved.');
    return 'handled';
  }
  const s = await settings(db, b);
  if (!s.enabled) {
    if (action) await reply('Callbacks are disabled.');
    return action ? 'handled' : 'skip';
  }
  if (link) {
    const pending = await db.state('take', alertKey(b), { token: link[1] });
    if (pending) await configure(db, b, { notify_chat: String(chat.id) });
    await reply(
      pending
        ? 'New lead alerts enabled for ' + b.name + '.'
        : 'Invalid or expired link. Request a new link in Leads.',
    );
    return 'handled';
  }
  if (!action) {
    const previous = await db.state('take', key);
    if (msg && !text.startsWith('/') && (previous || /^\+?[\d ()-]{6,}$/.test(text))) {
      await reply('No contact saved. Send /callback and use the Share Contact button.');
      return 'handled';
    }
    return 'offer';
  }
  const fields = JSON.stringify([b.name, s.collect_name, s.collect_service, s.collect_username]);
  if (msg?.contact) {
    const c = msg.contact;
    const flow = await db.state('take', key, { stage: 'consent', fields });
    if (!flow || c.user_id !== user.id || !/^\+?\d{5,15}$/.test(c.phone_number)) {
      await reply('No contact saved. Send /callback and share only your own contact.');
      return 'handled';
    }
    await db.rest('leads', 'POST', {
      bot_id: b.rowId,
      owner_id: b.owner,
      phone: c.phone_number,
      name: s.collect_name
        ? clean([c.first_name, c.last_name].filter(Boolean).join(' '), 160) || null
        : null,
      username: s.collect_username ? user.username || null : null,
      service: flow.service,
      consent_text: flow.consent,
    });
    await reply('Thank you. ' + b.name + ' received your callback request.');
    if (s.notify_chat)
      await send(
        s.notify_chat,
        'New callback request for ' + b.name + '. Open BotCraft → Dashboard → Leads to follow up.',
      ).catch(() => console.warn('Lead alert could not be delivered.'));
    return 'handled';
  }
  let service: string | null = s.collect_service ? 'General enquiry' : null;
  if (start) {
    const options = s.collect_service
      ? [
          ...new Set(
            (b.serviceItems?.length
              ? b.serviceItems.map((i) => i.service)
              : b.services.split(/,(?![^(]*\))/).map((x) => x.replace(/\s*\([^)]*\)\s*$/, ''))
            ).filter(Boolean),
          ),
        ].slice(0, 25)
      : [];
    if (options.length) {
      const id = nonce();
      await db.state('put', key, { stage: 'service', id, options, fields });
      await reply('What would you like a callback about?', {
        inline_keyboard: [
          ...options.map((v, i) => [{ text: v.slice(0, 55), callback_data: 'lead:' + id + ':' + i }]),
          [
            { text: 'General enquiry', callback_data: 'lead:' + id + ':general' },
            { text: 'Cancel', callback_data: 'lead:cancel' },
          ],
        ],
      });
      return 'handled';
    }
    await db.state('take', key);
  } else {
    const [, id, choice] = data.split(':');
    const flow = await db.state('take', key, { stage: 'service', id, fields });
    if (!flow || !(choice === 'general' || (/^\d+$/.test(choice) && flow.options[Number(choice)]))) {
      await reply('This choice has expired. Send /callback to restart.');
      return 'handled';
    }
    if (choice !== 'general') service = flow.options[Number(choice)];
  }
  const details = [
    'phone number',
    s.collect_name && 'name',
    s.collect_username && 'Telegram username if available',
    service && 'enquiry (' + service + ')',
  ]
    .filter(Boolean)
    .join(', ');
  const consent =
    'By sharing your own contact, you agree that ' +
    b.name +
    ' may store your ' +
    details +
    ' only to follow up on this callback request. Telegram sends your contact name with your number.' +
    (!s.collect_name ? ' Your name will not be saved.' : '') +
    ' Choose Cancel to decline.';
  await reply(consent, {
    keyboard: [[{ text: 'Agree & Share Contact', request_contact: true }], [{ text: 'Cancel' }]],
    one_time_keyboard: true,
    resize_keyboard: true,
  });
  await db.state('put', key, { stage: 'consent', fields, consent, service });
  return 'handled';
}
