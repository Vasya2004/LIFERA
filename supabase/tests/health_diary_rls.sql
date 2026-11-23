-- Run after health_diary migration against a disposable Supabase-compatible database.
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
insert into public.health_diary_entries(user_id, occurred_on, title, body) values
 ('11111111-1111-4111-8111-111111111111','2026-11-23','Hand','Personal note'),
 ('22222222-2222-4222-8222-222222222222','2026-11-23','Other','Other person');
insert into public.existing_private(user_id, secret) values ('11111111-1111-4111-8111-111111111111', 'private');
insert into storage.objects(owner) values ('11111111-1111-4111-8111-111111111111');
create function pg_temp.assert_true(value boolean, message text) returns void language plpgsql as $$ begin if value is distinct from true then raise exception 'assertion failed: %', message; end if; end $$;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111"}', false);
select pg_temp.assert_true((select count(*) = 1 from public.health_diary_entries), 'normal user sees only own entry');
select pg_temp.assert_true((select count(*) = 1 from public.existing_private), 'normal user retains other data access');
insert into public.health_diary_ai_access(user_id,enabled) values ('11111111-1111-4111-8111-111111111111', false);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","client_id":"chatgpt"}', false);
select pg_temp.assert_true((select count(*) = 0 from public.health_diary_entries), 'OAuth sees no entries without consent');
select pg_temp.assert_true((select count(*) = 0 from public.existing_private), 'OAuth cannot access unrelated data');
select pg_temp.assert_true((select count(*) = 0 from storage.objects), 'OAuth cannot access storage');
do $$ begin
  begin
    insert into public.health_diary_entries(occurred_on,title,body,source) values ('2026-11-23','A','B','ai');
    raise exception 'insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
end $$;
with changed as (update public.health_diary_ai_access set enabled=true returning 1) select pg_temp.assert_true((select count(*)=0 from changed), 'OAuth cannot enable consent');
reset role;
update public.health_diary_ai_access set enabled=true, oauth_client_id='chatgpt';
set role authenticated;
select pg_temp.assert_true((select count(*) = 1 from public.health_diary_entries), 'OAuth sees own entries after consent');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","client_id":"other-client"}', false);
select pg_temp.assert_true((select count(*) = 0 from public.health_diary_entries), 'a different OAuth client cannot use consent');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","client_id":"chatgpt"}', false);
insert into public.health_diary_entries(occurred_on,title,body,source) values ('2026-11-23','Pain','Hand pain','ai');
with changed as (update public.health_diary_entries set title='Changed' returning 1) select pg_temp.assert_true((select count(*)=0 from changed), 'OAuth cannot update');
with removed as (delete from public.health_diary_entries returning 1) select pg_temp.assert_true((select count(*)=0 from removed), 'OAuth cannot delete');
reset role;
update public.health_diary_ai_access set enabled=false;
set role authenticated;
select pg_temp.assert_true((select count(*) = 0 from public.health_diary_entries), 'revocation takes effect immediately');
reset role;
