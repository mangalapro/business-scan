-- Business Scan update 2: new plans, location search, quote requests (leads) with consent records.
-- Run once in Supabase > SQL Editor after 0001_init.sql.

-- ---------- Plans: Free / Starter / Pro / Premium ----------
alter table public.businesses drop constraint if exists businesses_plan_check;
alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
update public.businesses set plan = 'starter' where plan = 'growth';
update public.subscriptions set plan = 'starter' where plan = 'growth';
alter table public.businesses add constraint businesses_plan_check check (plan in ('free','starter','pro','premium'));
alter table public.subscriptions add constraint subscriptions_plan_check check (plan in ('starter','pro','premium'));

-- ---------- Location search ----------
create index if not exists businesses_lat_lng_idx on public.businesses (lat, lng) where published;
create index if not exists businesses_city_idx on public.businesses (state, lower(city));

-- Published businesses within `miles` of a point, nearest first (straight-line distance).
create or replace function public.businesses_near(p_lat double precision, p_lng double precision, p_miles double precision)
returns table (business_id uuid, miles double precision)
language sql stable security invoker set search_path = public as $$
  select id, d from (
    select b.id,
      3958.8 * 2 * asin(sqrt(
        power(sin(radians(b.lat - p_lat) / 2), 2) +
        cos(radians(p_lat)) * cos(radians(b.lat)) * power(sin(radians(b.lng - p_lng) / 2), 2)
      )) as d
    from public.businesses b
    where b.published and b.lat is not null and b.lng is not null
      and b.lat between p_lat - p_miles / 69.0 and p_lat + p_miles / 69.0
      and b.lng between p_lng - p_miles / (69.0 * greatest(cos(radians(p_lat)), 0.01))
                    and p_lng + p_miles / (69.0 * greatest(cos(radians(p_lat)), 0.01))
  ) x
  where d <= p_miles
  order by d
  limit 200;
$$;

-- ---------- Leads (quote requests) ----------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  customer_id uuid not null references public.profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 120),
  zip text check (char_length(zip) <= 10),
  service text not null default '' check (char_length(service) <= 120),
  details text not null default '' check (char_length(details) <= 2000),
  contact_pref text not null default 'phone' check (contact_pref in ('phone','text','email')),
  source text not null default 'profile' check (source in ('profile','ai_search','landing')),
  status text not null default 'new' check (status in ('new','contacted','quoted','won','lost')),
  owner_note text not null default '' check (char_length(owner_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone is not null or email is not null)
);
create index on public.leads (business_id, created_at desc);
create index on public.leads (customer_id, created_at desc);

-- Proof of what the customer agreed to, word for word. Never edited or deleted by users.
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  business_id uuid not null references public.businesses on delete cascade,
  lead_id uuid not null references public.leads on delete cascade,
  purpose text not null default 'quote_contact',
  consent_text text not null,
  consent_version text not null,
  user_agent text,
  granted_at timestamptz not null default now()
);
create index on public.consent_records (lead_id);

alter table public.leads enable row level security;
alter table public.consent_records enable row level security;

create policy "customer creates lead" on public.leads for insert
  with check (customer_id = auth.uid() and status = 'new' and owner_note = '' and not public.owns_business(business_id));
create policy "see own leads" on public.leads for select
  using (customer_id = auth.uid() or public.owns_business(business_id));

create policy "customer records consent" on public.consent_records for insert
  with check (user_id = auth.uid()
    and exists (select 1 from public.leads l where l.id = lead_id and l.customer_id = auth.uid() and l.business_id = consent_records.business_id));
create policy "see consent" on public.consent_records for select
  using (user_id = auth.uid() or public.owns_business(business_id));

-- Owners change only the status and their private note.
create or replace function public.update_lead(p_lead uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('new','contacted','quoted','won','lost') then raise exception 'Bad status'; end if;
  update public.leads set status = p_status, owner_note = left(coalesce(p_note, ''), 1000), updated_at = now()
  where id = p_lead and public.owns_business(business_id);
end $$;
