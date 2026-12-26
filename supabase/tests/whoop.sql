-- Run in an isolated migrated PostgreSQL instance; all fixtures are rolled back.
begin;
insert into auth.users (id,email) values
 ('00000000-0000-4000-8000-000000000021','whoop-a@example.test'),
 ('00000000-0000-4000-8000-000000000022','whoop-b@example.test');
insert into public.whoop_connections (user_id,whoop_user_id,access_token,refresh_token,expires_at)
 values ('00000000-0000-4000-8000-000000000021','123','encrypted-access','encrypted-refresh',now());
insert into public.whoop_records (user_id,kind,provider_id,occurred_at,payload)
 values ('00000000-0000-4000-8000-000000000021','recovery','99',now(),'{"score":50}');
insert into public.whoop_records (user_id,kind,provider_id,occurred_at,payload)
 values ('00000000-0000-4000-8000-000000000021','recovery','99',now(),'{"score":70}')
 on conflict (user_id,kind,provider_id) do update set payload=excluded.payload;
insert into public.whoop_webhook_events (user_id,trace_id,event_type,provider_id) values ('00000000-0000-4000-8000-000000000021','trace-test','sleep.updated','sleep-test');
insert into public.whoop_webhook_events (user_id,trace_id,event_type,provider_id) values ('00000000-0000-4000-8000-000000000021','trace-test','sleep.updated','sleep-test') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
do $$ begin
 assert not has_table_privilege('authenticated','public.whoop_connections','select');
 assert not has_table_privilege('authenticated','public.whoop_records','insert');
 assert not has_table_privilege('authenticated','public.whoop_webhook_events','select');
 assert (select count(*) from public.whoop_records)=1;
 assert (select payload->>'score' from public.whoop_records)='70';
 assert (public.lifera_whoop_status()->>'connected')::boolean;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
do $$ begin
 assert (select count(*) from public.whoop_records)=0;
 assert not (public.lifera_whoop_status()->>'connected')::boolean;
end $$;
reset role;
do $$ begin
 assert not has_table_privilege('anon','public.whoop_records','select');
 assert (select count(*) from public.whoop_webhook_events)=1;
 assert not has_function_privilege('anon','public.lifera_whoop_status()','execute');
end $$;
rollback;
