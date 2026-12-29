import type { BusinessProfile, FAQItem } from '../src/types.ts';
export type Env = Record<string, string | undefined>;
export type Body = Record<string, any>;
export type Bot = Omit<BusinessProfile, 'faqs'> & {
  rowId: string;
  owner: string;
  telegramId: number | null;
  telegramOwner: number | null;
  registered: boolean;
  faqs: (FAQItem & { clientId?: string })[];
};
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function handleOf(value: unknown) {
  const h = String(value ?? '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();
  if (!/^[a-z0-9_]{2,29}bot$/.test(h)) throw new ApiError(400, 'Invalid bot username.');
  return h;
}
export const nonce = () => crypto.randomUUID().replaceAll('-', '');
export const clean = (v: unknown, n = 300) =>
  String(v ?? '')
    .trim()
    .slice(0, n);
export function sanitize(item: Body) {
  const botHandle = handleOf(item?.botHandle ?? item?.handle);
  if (!clean(item.name) || !Array.isArray(item.faqs) || item.faqs.length > 25)
    throw new ApiError(400, 'Provide a business name and up to 25 FAQs.');
  const ids = new Set<string>();
  const faqs = item.faqs.map((f: Body, i: number) => {
    const id = clean(f?.id, 100) || 'faq-' + i,
      question = clean(f?.question, 200),
      answer = clean(f?.answer, 1000);
    if (ids.has(id) || !question || !answer)
      throw new ApiError(400, 'Check for duplicate FAQ IDs or empty answers.');
    ids.add(id);
    return { id, question, answer };
  });
  const serviceItems = Array.isArray(item.serviceItems)
    ? item.serviceItems.slice(0, 25).map((s: Body, i: number) => ({
        id: clean(s?.id, 100) || 'service-' + i,
        service: clean(s?.service, 160),
        pricing: clean(s?.pricing, 80),
      }))
    : [];
  return {
    botHandle,
    name: clean(item.name, 120),
    category: clean(item.category),
    phone: clean(item.phone, 60),
    address: clean(item.address),
    website: clean(item.website, 600),
    hours: clean(item.hours),
    openingTime: clean(item.openingTime, 20),
    closingTime: clean(item.closingTime, 20),
    additionalInfo: clean(item.additionalInfo, 1000),
    welcomeMessage: clean(item.welcomeMessage, 600),
    services: clean(item.services, 1500),
    serviceItems,
    faqs,
    botActive: item.botActive !== false,
  };
}
export class Database {
  base: string;
  key: string;
  constructor(env: Env) {
    this.base = (env.SUPABASE_URL || '').replace(/\/$/, '');
    this.key = env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (
      !/^https:\/\/[\w.-]+$/.test(this.base) ||
      this.base.includes('YOUR_PROJECT_REF') ||
      !this.key ||
      /^(MY_|sb_publishable_)/.test(this.key)
    )
      throw new ApiError(503, 'Configure Supabase server bindings in Cloudflare Pages.');
  }
  async user(req: Request): Promise<string> {
    const token = req.headers.get('Authorization') || '';
    if (!/^Bearer \S+$/i.test(token)) throw new ApiError(401, 'Please sign in.');
    const r = await fetch(this.base + '/auth/v1/user', {
      headers: { apikey: this.key, Authorization: token },
      redirect: 'error',
    });
    if (!r.ok) throw new ApiError(r.status >= 500 ? 503 : 401, 'Could not verify your sign-in.');
    const { id } = (await r.json()) as Body;
    if (!id) throw new ApiError(401, 'Please sign in.');
    return id;
  }
  async rest(
    path: string,
    method = 'GET',
    body?: unknown,
    prefer = 'return=representation',
  ): Promise<any> {
    const headers: Record<string, string> = {
      apikey: this.key,
      'Content-Type': 'application/json',
      Prefer: prefer,
    };
    if (!this.key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + this.key;
    const r = await fetch(this.base + '/rest/v1/' + path, {
      method,
      headers,
      body: JSON.stringify(body),
      redirect: 'error',
    });
    if (!r.ok) {
      const err = (await r.json().catch(() => ({}))) as Body;
      if (err.code === '42501' || r.status === 409)
        throw new ApiError(409, 'Bot unavailable or already registered.');
      throw new ApiError(
        503,
        'Supabase request failed. Check server credentials and apply the latest schema.sql.',
      );
    }
    return r.status === 204 ? null : r.json();
  }
  async state(
    op: 'put' | 'get' | 'take' | 'clear' | 'claim',
    k: string,
    v: Body | null = null,
    ttl = 600,
  ) {
    return this.rest('rpc/bc_state', 'POST', { op, k, v, ttl });
  }
  async sync(uid: string, items: Body[]) {
    if (!Array.isArray(items) || !items.length || items.length > 25)
      throw new ApiError(400, 'Invalid businesses.');
    const rows = items.map(sanitize);
    if (new Set(rows.map((i) => i.botHandle)).size !== rows.length)
      throw new ApiError(400, 'Duplicate bot usernames.');
    return this.rest('rpc/bc_sync', 'POST', { uid, items: rows });
  }
  async bots(uid?: string, handle?: string): Promise<Bot[]> {
    if (!uid && !handle) throw new ApiError(400, 'Missing bot scope.');
    const fields =
      'id,username,telegram_bot_id,telegram_owner_id,bot_active,webhook_registered,businesses!inner(*,faqs(*)' +
      (uid ? ',query_logs(*)' : '') +
      ')';
    const query = new URLSearchParams({
      select: fields,
      order: 'updated_at.desc',
      'businesses.faqs.order': 'order_index.asc',
    });
    if (uid) {
      query.set('businesses.user_id', 'eq.' + uid);
      query.set('businesses.query_logs.order', 'created_at.desc');
      query.set('businesses.query_logs.limit', '12');
    }
    if (handle) query.set('username', 'eq.' + handle);
    const rows = await this.rest('bots?' + query);
    return rows
      .filter(
        (r: Body) =>
          r.businesses?.user_id &&
          (!uid || r.businesses.user_id === uid) &&
          (!handle || r.username === handle),
      )
      .map((r: Body) => {
        const b = r.businesses,
          connected = !!(r.telegram_bot_id && r.webhook_registered);
        return {
          rowId: r.id,
          owner: b.user_id,
          telegramId: r.telegram_bot_id,
          telegramOwner: r.telegram_owner_id,
          registered: r.webhook_registered,
          id: b.id,
          botHandle: r.username,
          botActive: r.bot_active !== false,
          connected,
          webhookEndpoint: '/api/telegram/bot-webhook/' + r.username,
          webhookStatus: connected ? 'Registered' : 'Awaiting Telegram Confirm',
          name: b.name,
          category: b.category || '',
          phone: b.phone || '',
          address: b.address || '',
          website: b.website || '',
          hours: typeof b.hours === 'string' ? b.hours : b.hours?.display || '',
          openingTime: b.opening_time || '',
          closingTime: b.closing_time || '',
          services: b.services || '',
          serviceItems: b.service_items || [],
          additionalInfo: b.additional_info || '',
          welcomeMessage: b.welcome_message || '',
          totalQueries30d: b.total_queries_30d || 0,
          fallbackQueries30d: b.fallback_queries_30d || 0,
          faqs: (b.faqs || []).map((f: Body) => ({
            id: f.id,
            clientId: f.client_id,
            question: f.question,
            answer: f.answer,
            hits: f.hits || 0,
          })),
          recentQueries: (b.query_logs || []).map((q: Body) => ({
            id: q.id,
            query: q.query,
            matchedFaqId: q.matched_faq_id,
            matchedQuestion: q.matched_question,
            score: q.score,
            timestamp: q.created_at,
            source: q.source,
          })),
        };
      });
  }
  async bot(handle: string, uid?: string) {
    const [bot] = await this.bots(uid, handle);
    if (!bot) throw new ApiError(404, 'Save this bot in your account first.');
    return bot;
  }
  event(bot: Bot, question: string, faq: FAQItem | null, score: number, origin: string) {
    return this.rest('rpc/bc_event', 'POST', {
      bid: bot.id,
      question_text: question,
      faq_id: faq?.id ?? null,
      similarity: score,
      origin,
    });
  }
}
export function publicBot({ rowId, owner, telegramId, telegramOwner, registered, ...profile }: Bot) {
  return profile;
}
