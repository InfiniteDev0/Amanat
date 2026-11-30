-- Shops and currencies after setup (20261130100000): changing the currencies
-- traded, deleting the main shop, deleting the last one (starting over).
-- Run with `pnpm exec supabase test db`. Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'amina@example.com',
   '{"first_name": "Amina", "phone": "+254712345678", "language": "en", "terms_version": "2026-10-20"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bashir@example.com',
   '{"first_name": "Bashir", "phone": "+254711111111", "language": "so", "terms_version": "2026-10-20"}');

create temporary table ids (name text primary key, id uuid);
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';

-- Set up with shillings only, as the production shop was.
insert into ids select 'eastleigh', complete_onboarding('{
  "profile": {"first_name": "Amina", "phone": "+254712345678", "language": "en"},
  "shop": {"name": "Eastleigh", "location": "", "base_currency": "KES", "currencies": ["KES"], "time_zone": "Africa/Nairobi"},
  "accounts": [{"name": "Cash KES", "type": "cash", "currency": "KES", "opening_amount": 0}]
}');
insert into ids select 'garissa', create_shop('{"name": "Garissa", "accounts": [{"name": "Cash KES", "type": "cash", "currency": "KES", "opening_amount": 0}]}');

-- ── Currencies ───────────────────────────────────────────────────────────────

select lives_ok(
  $$ select set_currencies('USD', array['USD', 'KES'], '[{"name": "Cash USD", "type": "cash", "currency": "USD"}, {"name": "Sallam", "type": "bank", "currency": "USD", "provider": "Sallam"}]') $$,
  'dollars added, and counted in'
);
select results_eq(
  $$ select base_currency, currencies from workspaces $$,
  $$ values ('USD', array['USD', 'KES']) $$,
  'the business now trades USD and KES, counted in USD'
);
select is(
  (select count(*)::int from accounts where currency = 'USD'),
  4, 'every shop got Cash USD and Sallam'
);

select set_currencies('USD', array['USD', 'KES'], '[{"name": "Cash USD", "type": "cash", "currency": "USD"}]');
select is((select count(*)::int from accounts where currency = 'USD'), 4, 'asked again, no account twice');

select throws_ok(
  $$ select set_currencies('SOS', array['USD', 'KES'], '[]') $$,
  '22023', null,
  'the base has to be one of the currencies traded'
);
select throws_ok(
  $$ select set_currencies('USD', array['USD', 'USD'], '[]') $$,
  '22023', null,
  'each currency once'
);

select set_currencies('USD', array['USD'], '[]');
select is(
  (select count(*)::int from accounts where currency = 'KES' and archived),
  2, 'shillings dropped: their accounts archived, not deleted'
);
select set_currencies('USD', array['USD', 'KES'], '[]');
select is(
  (select count(*)::int from accounts where currency = 'KES' and archived),
  0, 'traded again: they come back'
);

-- ── Deleting ─────────────────────────────────────────────────────────────────

select delete_shop((select id from ids where name = 'eastleigh'));
select results_eq(
  $$ select name, is_main from shops $$,
  $$ values ('Garissa', true) $$,
  'the main shop deleted: Garissa is main now'
);

select delete_shop((select id from ids where name = 'garissa'));
select is_empty($$ select 1 from workspaces $$, 'the last shop deleted: the business goes with it');
select is(
  (select onboarding_completed_at from profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  null, 'and setup opens again'
);

-- ── Bashir ───────────────────────────────────────────────────────────────────

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}';
select throws_ok(
  $$ select set_currencies('USD', array['USD'], '[]') $$,
  '22023', null,
  'someone with no business of their own changes no currencies'
);

select * from finish();
rollback;
