-- Performance advisor fixes. Same access rules, evaluated more efficiently.
begin;

-- Reads the current plan without a self-referencing subquery inside the businesses policy.
create or replace function public.current_business_plan(bid uuid) returns text
language sql stable security invoker set search_path = public as $$
  select plan from public.businesses where id = bid;
$$;

-- 1) Look up the signed-in user once per query instead of once per row.
alter policy "log own activity" on public.activity_events with check (user_id = (select auth.uid()));
alter policy "read own activity" on public.activity_events using (user_id = (select auth.uid()));
alter policy "book" on public.bookings with check (user_id = (select auth.uid()) and status = 'requested');
alter policy "see bookings" on public.bookings using (user_id = (select auth.uid()) or public.owns_business(business_id));
alter policy "read published businesses" on public.businesses using (published or owner_id = (select auth.uid()));
alter policy "create business" on public.businesses with check (owner_id = (select auth.uid()) and plan = 'free');
alter policy "update own business" on public.businesses using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and plan = public.current_business_plan(id));
alter policy "delete own business" on public.businesses using (owner_id = (select auth.uid()));
alter policy "comment" on public.comments with check (user_id = (select auth.uid()));
alter policy "delete own comment" on public.comments using (user_id = (select auth.uid()));
alter policy "customer records consent" on public.consent_records with check (user_id = (select auth.uid())
  and exists (select 1 from public.leads l where l.id = lead_id and l.customer_id = (select auth.uid()) and l.business_id = consent_records.business_id));
alter policy "see consent" on public.consent_records using (user_id = (select auth.uid()) or public.owns_business(business_id));
alter policy "claim deal" on public.deal_claims with check (user_id = (select auth.uid()));
alter policy "customer creates lead" on public.leads with check (customer_id = (select auth.uid()) and status = 'new' and owner_note = '' and not public.owns_business(business_id));
alter policy "see own leads" on public.leads using (customer_id = (select auth.uid()) or public.owns_business(business_id));
alter policy "see messages" on public.messages using (customer_id = (select auth.uid()) or public.owns_business(business_id));
alter policy "like" on public.post_likes with check (user_id = (select auth.uid()));
alter policy "unlike" on public.post_likes using (user_id = (select auth.uid()));
alter policy "update own profile" on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()) and is_admin = false);
alter policy "recommend" on public.recommendations with check (user_id = (select auth.uid()) and not public.owns_business(business_id));
alter policy "unrecommend" on public.recommendations using (user_id = (select auth.uid()));
alter policy "review" on public.reviews with check (user_id = (select auth.uid()) and not public.owns_business(business_id) and owner_reply is null);
alter policy "edit own review" on public.reviews using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "delete own review" on public.reviews using (user_id = (select auth.uid()));

-- 2) One rule per action. Everyone can already read these tables, so owner rules only need to cover writes.
drop policy "owner menu" on public.menu_items;
create policy "owner adds menu" on public.menu_items for insert with check (public.owns_business(business_id));
create policy "owner edits menu" on public.menu_items for update using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner deletes menu" on public.menu_items for delete using (public.owns_business(business_id));
drop policy "owner posts" on public.posts;
create policy "owner adds posts" on public.posts for insert with check (public.owns_business(business_id));
create policy "owner edits posts" on public.posts for update using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner deletes posts" on public.posts for delete using (public.owns_business(business_id));
drop policy "owner deals" on public.deals;
create policy "owner adds deals" on public.deals for insert with check (public.owns_business(business_id));
create policy "owner edits deals" on public.deals for update using (public.owns_business(business_id)) with check (public.owns_business(business_id));
create policy "owner deletes deals" on public.deals for delete using (public.owns_business(business_id));
drop policy "customer sends" on public.messages;
drop policy "business replies" on public.messages;
create policy "send messages" on public.messages for insert with check (
  (customer_id = (select auth.uid()) and from_business = false)
  or (public.owns_business(business_id) and from_business = true));

commit;
