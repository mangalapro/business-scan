-- Paid add-ons for Free accounts: show a logo ($1/mo) and show a license ($1/mo), each with a 30-day free trial.
-- Paid plans (starter, pro, premium) include both. Rows are written only by the Stripe webhook (service role).

create table if not exists public.business_addons (
  business_id uuid not null references public.businesses on delete cascade,
  addon text not null check (addon in ('logo','license')),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status text not null,                 -- Stripe status: trialing, active, past_due, canceled...
  trial_used boolean not null default true,
  current_period_end timestamptz,
  updated_at timestamptz not null default now(),
  primary key (business_id, addon)
);

alter table public.business_addons enable row level security;
-- Owners can see their own add-ons. No insert/update/delete policies: only the webhook (service role) writes.
create policy "owner sees addons" on public.business_addons for select using (public.owns_business(business_id));

-- Which add-ons are switched on for a list of businesses (paid plan, or an active/trialing add-on).
-- Security definer so public pages can check it without seeing billing details.
create or replace function public.business_features(ids uuid[])
returns table (business_id uuid, logo_ok boolean, license_ok boolean)
language sql stable security definer set search_path = public as $$
  select b.id,
    b.plan <> 'free' or exists (select 1 from public.business_addons a where a.business_id = b.id and a.addon = 'logo'
      and a.status in ('active','trialing') and (a.current_period_end is null or a.current_period_end > now())),
    b.plan <> 'free' or exists (select 1 from public.business_addons a where a.business_id = b.id and a.addon = 'license'
      and a.status in ('active','trialing') and (a.current_period_end is null or a.current_period_end > now()))
  from public.businesses b
  where b.id = any(ids);
$$;
grant execute on function public.business_features(uuid[]) to anon, authenticated;
