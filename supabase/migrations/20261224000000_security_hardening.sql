-- Security review, 2026-12-24.
--
-- Supabase gives EXECUTE on every new function in public to anon and authenticated by default.
-- Earlier migrations revoked internal helpers "from public, anon" only, so signed in people
-- could still call them straight through the API. add_notice was the dangerous one: anyone
-- signed in could write a notice into any account, naming any actor, which also queued a
-- WhatsApp message to that person and let the caller read the named actor's profile.
-- These helpers are only ever called from inside other security definer functions and
-- triggers, which run as their owner, so nothing in the app needs them.
revoke execute on function public.add_notice(uuid, uuid, public.notice_kind, uuid, integer, text)
  from public, anon, authenticated;
revoke execute on function public.invite_problem(public.invites) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- TRUNCATE skips row level security. The API cannot issue it, but no app role needs it.
revoke truncate on all tables in schema public from anon, authenticated;
