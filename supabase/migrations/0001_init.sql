-- Business Scan database. Run in Supabase > SQL Editor, or with `supabase db push`.

create extension if not exists "pgcrypto";

-- ---------- Categories ----------
create table public.categories (
  slug text primary key,
  name text not null unique,
  state_license text            -- California board that licenses this kind of business, if any
);

insert into public.categories (slug, name, state_license) values
 ('restaurants-food','Restaurants & Food',null),
 ('auto','Auto','Bureau of Automotive Repair (BAR)'),
 ('beauty-spa','Beauty & Spa','California Board of Barbering and Cosmetology'),
 ('health-medical','Health & Medical','Medical Board or Dental Board of California'),
 ('home-services','Home Services','Contractors State License Board (CSLB)'),
 ('fitness','Fitness',null),
 ('insurance-finance','Insurance & Finance','California Department of Insurance'),
 ('real-estate','Real Estate','California Department of Real Estate'),
 ('retail-shopping','Retail & Shopping',null),
 ('professional-services','Professional Services',null),
 ('legal','Legal','State Bar of California'),
 ('education-tutoring','Education & Tutoring',null),
 ('childcare','Childcare','California Community Care Licensing'),
 ('pets','Pets',null),
 ('events-entertainment','Events & Entertainment',null),
 ('bars-nightlife','Bars & Nightlife','California ABC'),
 ('grocery-markets','Grocery & Markets',null),
 ('travel-hotels','Travel & Hotels',null),
 ('construction-trades','Construction & Trades','Contractors State License Board (CSLB)'),
 ('cleaning','Cleaning',null),
 ('tech-phone-repair','Tech & Phone Repair',null),
 ('arts-photography','Arts & Photography',null),
 ('transportation-logistics','Transportation & Logistics',null),
 ('wedding-party','Wedding & Party',null),
 ('religious-community','Religious & Community',null),
 ('nonprofits','Nonprofits',null),
 ('government-public','Government & Public Services',null);

-- ---------- People ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Neighbor',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Businesses ----------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  slug text not null unique,
  name text not null,
  category_slug text not null references public.categories,
  description text not null default '',
  phone text,
  website text,
  email text,
  street text,
  city text not null default 'Long Beach',
  state text not null default 'CA',
  zip text,
  neighborhood text,
  lat double precision,
  lng double precision,
  price_level smallint check (price_level between 1 and 3),
  languages text[] not null default '{English}',
  services text[] not null default '{}',
  socials jsonb not null default '{}',          -- {"facebook":"https://...","instagram":"..."}
  hours jsonb not null default '{}',            -- {"mon":{"open":"09:00","close":"18:00"},"sun":null}
  logo_url text,
  photo_urls text[] not null default '{}',
  google_place_id text,
  plan text not null default 'free' check (plan in ('free','growth','pro')),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.businesses (category_slug);

create table public.business_licenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  issuer text not null,
  license_number text not null,
  document_url text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  name text not null,
  note text not null default '',
  price text not null,            -- "$30", "From $49", "Free"
  sort smallint not null default 0
);

-- ---------- Activity ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  kind text not null check (kind in ('update','ad','deal','event')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);
create index on public.posts (created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.post_likes (
  post_id uuid references public.posts on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (post_id, user_id)
);

create table public.recommendations (
  business_id uuid references public.businesses on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text not null check (char_length(body) between 1 and 2000),
  owner_reply text,
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  type text not null check (type in ('deal','promotion','coupon')),
  badge text not null,
  title text not null,
  details text not null default '',
  terms text not null default 'One per customer. Can''t be combined with other offers.',
  code text not null,
  ends_at date not null,
  created_at timestamptz not null default now()
);

create table public.deal_claims (
  deal_id uuid references public.deals on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (deal_id, user_id)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  service text,
  note text,
  status text not null default 'requested' check (status in ('requested','confirmed','declined')),
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  customer_id uuid not null references public.profiles on delete cascade,
  from_business boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.messages (business_id, customer_id, created_at);

-- What a signed-in person does, used for "Recommended for you".
create table public.activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('view','like','comment','recommend','review','message')),
  category_slug text not null references public.categories,
  stars smallint,
  created_at timestamptz not null default now()
);

-- ---------- Money (written only by the Stripe webhook with the service key) ----------
create table public.subscriptions (
  business_id uuid primary key references public.businesses on delete cascade,
  plan text not null check (plan in ('growth','pro')),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status text not null,
  current_period_end timestamptz
);

create table public.sponsorships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  tier text not null check (tier in ('boost','featured','top')),
  post_id uuid references public.posts on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  stripe_ref text unique
);

create table public.scans (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  keyword text not null,
  grid jsonb not null,            -- [{"row":0,"col":0,"rank":3}, ...]
  top3_pct smallint,
  avg_rank numeric(4,1),
  rivals jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.scan_credits (
  business_id uuid primary key references public.businesses on delete cascade,
  extra int not null default 0
);

-- ---------- Stats and score ----------
-- Score: 20 + avg stars x 6 + reviews x 4 + recommendations x 0.6 + likes x 0.3, max 99.
-- Paid sponsorship is never part of the score.
create or replace view public.business_stats with (security_invoker = true) as
select b.id as business_id,
  coalesce(r.n,0) as review_count,
  coalesce(r.avg_stars,0)::numeric(3,2) as avg_stars,
  coalesce(rc.n,0) as rec_count,
  coalesce(l.n,0) as like_count,
  least(99, round(20 + coalesce(r.avg_stars,0)*6 + coalesce(r.n,0)*4 + coalesce(rc.n,0)*0.6 + coalesce(l.n,0)*0.3))::int as score,
  (select s.tier from public.sponsorships s where s.business_id=b.id and now() between s.starts_at and s.ends_at
     order by case s.tier when 'top' then 3 when 'featured' then 2 else 1 end desc limit 1) as sponsor_tier,
  exists (select 1 from public.business_licenses x where x.business_id=b.id and x.status='verified') as verified
from public.businesses b
left join (select business_id, count(*) n, avg(stars) avg_stars from public.reviews group by 1) r on r.business_id=b.id
left join (select business_id, count(*) n from public.recommendations group by 1) rc on rc.business_id=b.id
left join (select p.business_id, count(*) n from public.post_likes pl join public.posts p on p.id=pl.post_id group by 1) l on l.business_id=b.id;

-- ---------- Row level security ----------
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_licenses enable row level security;
alter table public.menu_items enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.recommendations enable row level security;
alter table public.reviews enable row level security;
alter table public.deals enable row level security;
alter table public.deal_claims enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.activity_events enable row level security;
alter table public.subscriptions enable row level security;
alter table public.sponsorships enable row level security;
alter table public.scans enable row level security;
alter table public.scan_credits enable row level security;

create or replace function public.owns_business(bid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.businesses where id = bid and owner_id = auth.uid());
$$;

-- Public reads
create policy "read categories" on public.categories for select using (true);
create policy "read profiles" on public.profiles for select using (true);
create policy "read published businesses" on public.businesses for select using (published or owner_id = auth.uid());
create policy "read menu" on public.menu_items for select using (true);
create policy "read posts" on public.posts for select using (true);
create policy "read comments" on public.comments for select using (true);
create policy "read likes" on public.post_likes for select using (true);
create policy "read recs" on public.recommendations for select using (true);
create policy "read reviews" on public.reviews for select using (true);
create policy "read deals" on public.deals for select using (true);
create policy "read claims count" on public.deal_claims for select using (true);
create policy "read sponsorships" on public.sponsorships for select using (true);
create policy "read licenses" on public.business_licenses for select using (true);

-- Own profile
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and is_admin = false);

-- Owners manage their business and its content
create policy "create business" on public.businesses for insert with check (owner_id = auth.uid() and plan = 'free');
create policy "update own business" on public.businesses for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and plan = (select plan from public.businesses x where x.id = businesses.id));
create policy "delete own business" on public.businesses for delete using (owner_id = auth.uid());
create policy "owner menu" on public.menu_items for all using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner posts" on public.posts for all using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner deals" on public.deals for all using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner adds license" on public.business_licenses for insert with check (public.owns_business(business_id) and status = 'pending');
create policy "owner reads scans" on public.scans for select using (public.owns_business(business_id));
create policy "owner reads plan" on public.subscriptions for select using (public.owns_business(business_id));
create policy "owner reads credits" on public.scan_credits for select using (public.owns_business(business_id));

-- Customers
create policy "comment" on public.comments for insert with check (user_id = auth.uid());
create policy "delete own comment" on public.comments for delete using (user_id = auth.uid());
create policy "like" on public.post_likes for insert with check (user_id = auth.uid());
create policy "unlike" on public.post_likes for delete using (user_id = auth.uid());
create policy "recommend" on public.recommendations for insert with check (user_id = auth.uid() and not public.owns_business(business_id));
create policy "unrecommend" on public.recommendations for delete using (user_id = auth.uid());
create policy "review" on public.reviews for insert with check (user_id = auth.uid() and not public.owns_business(business_id) and owner_reply is null);
create policy "edit own review" on public.reviews for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own review" on public.reviews for delete using (user_id = auth.uid());
create policy "claim deal" on public.deal_claims for insert with check (user_id = auth.uid());
create policy "book" on public.bookings for insert with check (user_id = auth.uid() and status = 'requested');
create policy "see bookings" on public.bookings for select using (user_id = auth.uid() or public.owns_business(business_id));
create policy "owner updates booking" on public.bookings for update using (public.owns_business(business_id));
create policy "see messages" on public.messages for select using (customer_id = auth.uid() or public.owns_business(business_id));
create policy "customer sends" on public.messages for insert with check (customer_id = auth.uid() and from_business = false);
create policy "business replies" on public.messages for insert with check (public.owns_business(business_id) and from_business = true);
create policy "log own activity" on public.activity_events for insert with check (user_id = auth.uid());
create policy "read own activity" on public.activity_events for select using (user_id = auth.uid());

-- Owners may reply to reviews on their business (only the owner_reply column changes).
create or replace function public.reply_to_review(review_id uuid, reply text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.reviews set owner_reply = left(reply, 1000)
  where id = review_id and public.owns_business(business_id);
end $$;

-- Only the business owner may set owner_reply (blocks reviewers editing the business's reply).
create or replace function public.guard_owner_reply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_reply is distinct from old.owner_reply and not public.owns_business(new.business_id)
     and coalesce(auth.uid()::text, '') <> '' then
    raise exception 'Only the business can reply to reviews';
  end if;
  return new;
end $$;
create trigger reviews_owner_reply_guard before update on public.reviews
  for each row execute function public.guard_owner_reply();

-- Storage bucket for logos, photos and license documents.
insert into storage.buckets (id, name, public) values ('media','media', true) on conflict do nothing;
create policy "upload own media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read media" on storage.objects for select using (bucket_id = 'media');

-- License documents stay private: only the uploader (and admins via the service key) can read them.
insert into storage.buckets (id, name, public) values ('licenses','licenses', false) on conflict do nothing;
create policy "upload own license doc" on storage.objects for insert to authenticated
  with check (bucket_id = 'licenses' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own license doc" on storage.objects for select to authenticated
  using (bucket_id = 'licenses' and (storage.foldername(name))[1] = auth.uid()::text);
