-- BotCraft | Complete Supabase setup and upgrade
-- Run the entire file in Supabase Dashboard > SQL Editor as the project administrator.
-- For fresh projects or the original BotCraft UUID schema. Back up live databases first.
-- Uses Supabase Auth, its built-in roles and PostgreSQL's built-in UUID generator.
-- This transaction preserves existing rows and replaces only BotCraft's named policies.
BEGIN;

-- Carry over pending requests, indexes and RPC permissions from the preceding release.
ALTER TABLE IF EXISTS public.botforge_state RENAME TO botcraft_state;
ALTER INDEX IF EXISTS public.botforge_state_expiry RENAME TO botcraft_state_expiry;
ALTER INDEX IF EXISTS public.botforge_faq_client RENAME TO botcraft_faq_client;
DO $migration$
BEGIN
  IF to_regprocedure('public.bf_state(text,text,jsonb,integer)') IS NOT NULL THEN
    ALTER FUNCTION public.bf_state(text,text,jsonb,integer) RENAME TO bc_state;
    ALTER FUNCTION public.bf_sync(uuid,jsonb) RENAME TO bc_sync;
    ALTER FUNCTION public.bf_event(uuid,text,uuid,double precision,text) RENAME TO bc_event;
  END IF;
END $migration$;

-- 1. BUSINESSES TABLE
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  category TEXT,
  website TEXT,
  hours JSONB,
  logo_url TEXT,
  gmaps_place_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Allow server-synced bots created before Supabase Auth login while keeping RLS intact
ALTER TABLE public.businesses ALTER COLUMN user_id DROP NOT NULL;

-- Add BotCraft profile & analytics columns safely
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS opening_time TEXT DEFAULT '';
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS closing_time TEXT DEFAULT '';
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS services TEXT DEFAULT '';
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS service_items JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS additional_info TEXT DEFAULT '';
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS welcome_message TEXT DEFAULT '';
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS total_queries_30d INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS fallback_queries_30d INTEGER NOT NULL DEFAULT 0;

-- 2. BOTS TABLE
CREATE TABLE IF NOT EXISTS public.bots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  telegram_bot_id BIGINT,
  username TEXT UNIQUE,
  display_name TEXT,
  token_encrypted TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'error')),
  webhook_registered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.bots ADD COLUMN IF NOT EXISTS bot_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.bots ADD COLUMN IF NOT EXISTS webhook_endpoint TEXT DEFAULT '';

-- 3. FAQS TABLE
CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.faqs ADD COLUMN IF NOT EXISTS hits INTEGER NOT NULL DEFAULT 0;

-- 4. QUERY LOGS TABLE (live Telegram + Dashboard simulator analytics)
CREATE TABLE IF NOT EXISTS public.query_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  matched_faq_id UUID REFERENCES public.faqs(id) ON DELETE SET NULL,
  matched_question TEXT,
  score DOUBLE PRECISION NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'telegram' CHECK (source IN ('telegram', 'simulator', 'button')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_businesses_user_id ON public.businesses(user_id);
CREATE INDEX IF NOT EXISTS idx_bots_business_id ON public.bots(business_id);
CREATE INDEX IF NOT EXISTS idx_bots_username ON public.bots(username);
CREATE INDEX IF NOT EXISTS idx_faqs_business_order ON public.faqs(business_id, order_index);
CREATE INDEX IF NOT EXISTS idx_query_logs_business_created ON public.query_logs(business_id, created_at DESC);

-- Explicit grants also support projects with automatic table grants disabled.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.businesses, public.bots, public.faqs, public.query_logs TO service_role;

-- ROW LEVEL SECURITY
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.query_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_own_businesses" ON public.businesses;
CREATE POLICY "users_own_businesses" ON public.businesses FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_access_own_bots" ON public.bots;
CREATE POLICY "users_access_own_bots" ON public.bots FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "users_access_own_faqs" ON public.faqs;
CREATE POLICY "users_access_own_faqs" ON public.faqs FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "users_access_own_query_logs" ON public.query_logs;
CREATE POLICY "users_access_own_query_logs" ON public.query_logs FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "service_role_businesses" ON public.businesses;
CREATE POLICY "service_role_businesses" ON public.businesses FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "service_role_bots" ON public.bots;
CREATE POLICY "service_role_bots" ON public.bots FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "service_role_faqs" ON public.faqs;
CREATE POLICY "service_role_faqs" ON public.faqs FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "service_role_query_logs" ON public.query_logs;
CREATE POLICY "service_role_query_logs" ON public.query_logs FOR ALL TO service_role USING (true);

-- Lead data is accessible only through the authenticated BotCraft server.
create table if not exists public.lead_settings (
  bot_id uuid references public.bots(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  collect_name boolean not null default true,
  collect_username boolean not null default false,
  collect_service boolean not null default true,
  notify_chat text,
  primary key (bot_id, owner_id)
);
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null,
  owner_id uuid not null,
  phone text not null,
  name text,
  username text,
  service text,
  consent_text text not null,
  consent_at timestamptz not null default now(),
  status text not null default 'New' check (status in ('New','Contacted','Converted','Closed')),
  foreign key (bot_id,owner_id) references public.lead_settings(bot_id,owner_id) on delete cascade
);
create index if not exists leads_by_bot on public.leads(bot_id,owner_id,consent_at desc);
alter table public.leads enable row level security;
alter table public.lead_settings enable row level security;
revoke all on public.leads, public.lead_settings from public, anon, authenticated;
grant select,insert,update,delete on public.leads, public.lead_settings to service_role;

-- Cloudflare Pages Functions use the service role after validating the Supabase session.
-- Clients must not edit Telegram bindings or ownership through the browser Data API.
revoke insert, update, delete, truncate on public.businesses, public.bots, public.faqs,
  public.query_logs from public, anon, authenticated;
alter table public.faqs add column if not exists client_id text;
create unique index if not exists botcraft_faq_client on public.faqs(business_id,client_id);
alter table public.bots add column if not exists telegram_owner_id bigint;

-- Temporary per-chat consent, pairing links, and webhook retry records.
create table if not exists public.botcraft_state (
  key text primary key,
  payload jsonb not null,
  expires_at timestamptz not null
);
alter table public.botcraft_state enable row level security;
revoke all on public.botcraft_state from public, anon, authenticated;
grant select,insert,update,delete on public.botcraft_state to service_role;
create index if not exists botcraft_state_expiry on public.botcraft_state(expires_at);

create or replace function public.bc_state(op text, k text, v jsonb default null, ttl integer default 600)
returns jsonb language plpgsql set search_path = public,pg_temp as $$
declare result jsonb;
begin
  if op='get' then
    select payload into result from botcraft_state where key=k and expires_at>now();
  elsif op='take' then
    delete from botcraft_state where key=k and expires_at>now()
      and (v is null or payload @> v) returning payload into result;
  elsif op='clear' then
    delete from botcraft_state where starts_with(key,k);
  elsif op in ('put','claim') then
    delete from botcraft_state where expires_at<=now();
    insert into botcraft_state(key,payload,expires_at) values(k,v,now()+make_interval(secs=>ttl))
      on conflict(key) do update set payload=excluded.payload,expires_at=excluded.expires_at
      where op='put' or botcraft_state.expires_at<=now() returning payload into result;
  else raise exception 'Unknown state action'; end if;
  return result;
end $$;

-- One atomic, owner-scoped transaction. Preserve existing FAQ IDs and hit counts.
create or replace function public.bc_sync(uid uuid, items jsonb)
returns integer language plpgsql set search_path = public,pg_temp as $$
declare item jsonb; h text; bid uuid; owner uuid; f jsonb; fid uuid; idx integer; keep uuid[]; external_id text;
begin
  if uid is null or jsonb_array_length(items) not between 1 and 25 then raise exception 'Invalid sync'; end if;
  for item in select value from jsonb_array_elements(items) order by value->>'botHandle' loop
    h:=item->>'botHandle';
    if h is null or h !~ '^[a-z0-9_]{2,29}bot$' then raise exception 'Invalid handle'; end if;
    perform pg_advisory_xact_lock(hashtext(h));
    select b.business_id, p.user_id into bid,owner from bots b join businesses p on p.id=b.business_id
      where b.username=h for update;
    if found then
      if owner is distinct from uid then raise exception 'Unavailable handle' using errcode='42501'; end if;
    else
      insert into businesses(user_id,name) values(uid,h) returning id into bid;
      insert into bots(business_id,username,webhook_endpoint) values(bid,h,'/api/telegram/bot-webhook/'||h);
    end if;
    update businesses set name=coalesce(nullif(item->>'name',''),h),category=item->>'category',
      phone=item->>'phone',address=item->>'address',website=item->>'website',
      hours=jsonb_build_object('display',item->>'hours','open',item->>'openingTime','close',item->>'closingTime'),
      opening_time=coalesce(item->>'openingTime',opening_time),closing_time=coalesce(item->>'closingTime',closing_time),
      services=item->>'services',service_items=coalesce(item->'serviceItems','[]'::jsonb),
      welcome_message=item->>'welcomeMessage',additional_info=item->>'additionalInfo',updated_at=now() where id=bid;
    update bots set display_name=item->>'name',bot_active=coalesce((item->>'botActive')::boolean,bot_active),
      updated_at=now() where username=h;
    if item ? 'faqs' then
      idx:=0; keep:='{}';
      for f in select value from jsonb_array_elements(item->'faqs') loop
        external_id:=f->>'id';
        select id into fid from faqs where business_id=bid and (client_id=external_id or id::text=external_id);
        if fid is null then
          insert into faqs(business_id,client_id,question,answer,order_index)
            values(bid,external_id,f->>'question',f->>'answer',idx) returning id into fid;
        else
          update faqs set question=f->>'question',answer=f->>'answer',order_index=idx where id=fid;
        end if;
        keep:=array_append(keep,fid); idx:=idx+1;
      end loop;
      delete from faqs where business_id=bid and not(id=any(keep));
    end if;
  end loop;
  return jsonb_array_length(items);
end $$;

create or replace function public.bc_event(bid uuid, question_text text, faq_id uuid, similarity double precision, origin text)
returns jsonb language plpgsql set search_path = public,pg_temp as $$
declare q text; stats jsonb;
begin
  update businesses set total_queries_30d=total_queries_30d+1,
    fallback_queries_30d=fallback_queries_30d+case when faq_id is null then 1 else 0 end
    where id=bid returning jsonb_build_object('totalQueries30d',total_queries_30d,'fallbackQueries30d',fallback_queries_30d) into stats;
  if faq_id is not null then
    update faqs set hits=hits+1 where id=faq_id and business_id=bid returning question into q;
    if not found then raise exception 'Unknown FAQ'; end if;
  end if;
  insert into query_logs(business_id,query,matched_faq_id,matched_question,score,source)
    values(bid,left(question_text,300),faq_id,q,similarity,origin);
  return stats;
end $$;

revoke execute on function public.bc_sync(uuid,jsonb),public.bc_state(text,text,jsonb,integer),
  public.bc_event(uuid,text,uuid,double precision,text) from public,anon,authenticated;
grant execute on function public.bc_sync(uuid,jsonb),public.bc_state(text,text,jsonb,integer),
  public.bc_event(uuid,text,uuid,double precision,text) to service_role;

-- Ask Supabase's REST API to refresh its schema after commit.
NOTIFY pgrst, 'reload schema';
COMMIT;

-- Expect seven rows, each with row_security_enabled = true.
SELECT c.relname AS botcraft_table, c.relrowsecurity AS row_security_enabled
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
  AND c.relname IN ('businesses', 'bots', 'faqs', 'query_logs', 'lead_settings', 'leads', 'botcraft_state')
ORDER BY c.relname;
