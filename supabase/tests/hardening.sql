-- What the API lets signed in people and visitors call, and the add_notice hole from the
-- 2026-12-24 security review. Run with supabase/tests/run.sh.
\set ON_ERROR_STOP 1
\set QUIET 1

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(cond boolean, what text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok - %', what;
end $$;

create function tests.fails(stmt text, what text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok - %', what;
    return;
  end;
  raise exception 'FAILED: % (it was allowed)', what;
end $$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Every function in public a role may call. A new one must be added here on purpose; an
-- internal helper must be revoked from anon and authenticated instead.
create table tests.callable (role text, fn text);
insert into tests.callable
select r, p.proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join unnest(array['anon', 'authenticated']) r
where n.nspname = 'public' and has_function_privilege(r, p.oid, 'execute');

select tests.ok(
  not exists (
    select 1 from tests.callable
    where role = 'anon' and fn not in ('hash_token', 'invite_preview', 'open_view')
  ),
  'visitors can call only hash_token, invite_preview and open_view');

select tests.ok(
  not exists (
    select 1 from tests.callable
    where role = 'authenticated' and fn not in (
      -- Called by the app.
      'accept_invite', 'billing_cancel', 'billing_resume', 'billing_schedule_change',
      'create_tree', 'hash_token', 'invite_preview', 'my_owned_trees', 'my_role',
      'notify_member', 'notify_submission', 'open_view', 'publish_view', 'reviewer_cap',
      'set_member_role', 'set_tree_key', 'set_view_open', 'transfer_ownership', 'tree_key',
      'tree_paused',
      -- Called by row level security policies, so they must stay callable.
      'acted_for_me', 'my_role_at', 'shares_tree_with', 'tree_paused_at', 'view_slug_at')
  ),
  'signed in people can call only the functions on the list');

select tests.ok(
  not has_function_privilege('authenticated', 'public.add_notice(uuid, uuid, public.notice_kind, uuid, integer, text)', 'execute'),
  'add_notice is internal');

select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated')
      and privilege_type = 'TRUNCATE'),
  'no app role may truncate a table');

-- The hole itself: a stranger writing a notice into someone else's account.
insert into auth.users (id, phone) values
  ('00000000-0000-4000-8000-0000000000a1', '966500000001'),
  ('00000000-0000-4000-8000-0000000000b1', '966500000002');
update public.profiles set first_name = 'نورة', notify = 'whatsapp'
where id = '00000000-0000-4000-8000-0000000000b1';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', false);
set role authenticated;
select set_config('tests.tree', public.create_tree()::text, false);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', false);
set role authenticated;
select tests.fails(
  format($$select public.add_notice('00000000-0000-4000-8000-0000000000b1', %L, 'owner_now',
    '00000000-0000-4000-8000-0000000000a1')$$, current_setting('tests.tree')),
  'a stranger cannot write a notice into another account');
select tests.fails(
  format($$select public.add_notice('00000000-0000-4000-8000-0000000000a1', %L, 'joined',
    '00000000-0000-4000-8000-0000000000b1')$$, current_setting('tests.tree')),
  'nor fake a notice from someone to read their profile');
select tests.ok(
  not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000b1'),
  'so their profile stays hidden');
reset role;
select tests.ok((select count(*) from public.wa_outbox) = 0, 'and no WhatsApp message is queued');
