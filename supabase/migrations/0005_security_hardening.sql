-- Security advisor fixes. The site keeps working the same; fewer internals are reachable from outside.
begin;

-- Ownership check: still used by the access rules, no longer callable through the public API.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;
alter function public.owns_business(uuid) set schema private;
grant execute on function private.owns_business(uuid) to anon, authenticated, service_role;

create or replace function public.reply_to_review(review_id uuid, reply text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.reviews set owner_reply = left(reply, 1000)
  where id = review_id and private.owns_business(business_id);
end $$;

create or replace function public.guard_owner_reply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_reply is distinct from old.owner_reply and not private.owns_business(new.business_id)
     and coalesce(auth.uid()::text, '') <> '' then
    raise exception 'Only the business can reply to reviews';
  end if;
  return new;
end $$;

create or replace function public.update_lead(p_lead uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('new','contacted','quoted','won','lost') then raise exception 'Bad status'; end if;
  update public.leads set status = p_status, owner_note = left(coalesce(p_note, ''), 1000), updated_at = now()
  where id = p_lead and private.owns_business(business_id);
end $$;

-- Owner actions need a signed-in user.
revoke execute on function public.reply_to_review(uuid, text) from public, anon;
revoke execute on function public.update_lead(uuid, text, text) from public, anon;
grant execute on function public.reply_to_review(uuid, text) to authenticated, service_role;
grant execute on function public.update_lead(uuid, text, text) to authenticated, service_role;

-- Trigger functions run by themselves; nobody needs to call them directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_owner_reply() from public, anon, authenticated;
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- Public image links work without this rule; it only let anyone list every file. Uploaders can still see their own.
drop policy "read media" on storage.objects;
create policy "read own media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
