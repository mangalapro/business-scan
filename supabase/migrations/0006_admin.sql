-- Admin area (/admin): site settings, admin history, and locks that only an admin can open.
-- Run once in Supabase > SQL Editor after 0005.
begin;

-- ---------- Site settings (always exactly one row) ----------
create table if not exists public.site_settings (
  id boolean primary key default true check (id),
  banner_on boolean not null default false,
  banner_text text not null default '' check (char_length(banner_text) <= 300),
  support_email text not null default '' check (char_length(support_email) <= 120),
  allow_listings boolean not null default true,
  allow_reviews boolean not null default true,
  allow_posts boolean not null default true,
  allow_quotes boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values (true) on conflict do nothing;
alter table public.site_settings enable row level security;
-- Everyone can read them (the banner is public). No write policies: only the admin area (service role) writes.
drop policy if exists "read site settings" on public.site_settings;
create policy "read site settings" on public.site_settings for select using (true);

-- ---------- Admin history. No policies at all: only the admin area (service role) can read or write it. ----------
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles on delete set null,
  admin_name text not null default '',
  action text not null,
  target text not null default '',
  details text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);
alter table public.admin_log enable row level security;

-- ---------- A listing hidden by an admin stays hidden: owners can't switch `published` back on ----------
create or replace function public.guard_published() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.published is distinct from old.published and coalesce(auth.role(), '') in ('anon', 'authenticated') then
    raise exception 'Only a site admin can show or hide a listing';
  end if;
  return new;
end $$;
drop trigger if exists businesses_published_guard on public.businesses;
create trigger businesses_published_guard before update on public.businesses
  for each row execute function public.guard_published();

-- ---------- Pause switches, enforced here so they can't be skipped by calling the API directly ----------
create or replace function public.guard_paused() returns trigger
language plpgsql set search_path = public as $$
declare allowed boolean;
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;
  select case tg_argv[0]
    when 'listings' then allow_listings when 'reviews' then allow_reviews
    when 'posts' then allow_posts when 'quotes' then allow_quotes end
  into allowed from public.site_settings;
  if allowed is false then raise exception 'New % are paused right now. Please try again later.', tg_argv[1]; end if;
  return new;
end $$;
drop trigger if exists pause_listings on public.businesses;
create trigger pause_listings before insert on public.businesses for each row execute function public.guard_paused('listings', 'listings');
drop trigger if exists pause_reviews on public.reviews;
create trigger pause_reviews before insert on public.reviews for each row execute function public.guard_paused('reviews', 'reviews');
drop trigger if exists pause_posts on public.posts;
create trigger pause_posts before insert on public.posts for each row execute function public.guard_paused('posts', 'posts and deals');
drop trigger if exists pause_deals on public.deals;
create trigger pause_deals before insert on public.deals for each row execute function public.guard_paused('posts', 'posts and deals');
drop trigger if exists pause_quotes on public.leads;
create trigger pause_quotes before insert on public.leads for each row execute function public.guard_paused('quotes', 'quote requests');

-- Table access, spelled out so it doesn't depend on the project's defaults.
revoke all on public.site_settings, public.admin_log from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant all on public.site_settings, public.admin_log to service_role;

revoke execute on function public.guard_published() from public, anon, authenticated;
revoke execute on function public.guard_paused() from public, anon, authenticated;

commit;
