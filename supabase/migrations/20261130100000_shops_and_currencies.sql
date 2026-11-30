-- Shops and currencies after setup (2026-11-30):
--
-- 1. Any shop can be deleted. The main one hands "main" to the next shop; the
--    only one takes the whole business with it (every shop, account, rate,
--    exchange and amanat) and opens setup again, so you can start over.
-- 2. The currencies the business trades, and the one it counts in, can be
--    changed. A newly traded currency gets its accounts in every shop (the
--    app sends setup's suggestions: $ Cash and Sallam, KSh Cash and M-Pesa,
--    Cash for any other); one no longer traded has its accounts archived,
--    never deleted, so their records stay, and come back if it's traded again.

-- ── Delete a shop (replaces 20261105140000's, which refused the main one) ────

create or replace function public.delete_shop(shop uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  business uuid := public.owned_shop_workspace(shop);
  was_main boolean;
  heir uuid;
begin
  select is_main into was_main from public.shops where id = shop and workspace_id = business;
  if not found then
    raise exception 'no such shop' using errcode = 'P0002';
  end if;

  -- The shop that takes over: the oldest of the others.
  select id into heir
  from public.shops
  where workspace_id = business and id <> shop
  order by created_at, id
  limit 1;

  if heir is null then
    -- The only shop: the business goes with it, and setup opens again.
    delete from public.workspaces where id = business;
    update public.profiles
    set onboarding_completed_at = null, onboarding_step = 0, onboarding_data = null
    where id = (select auth.uid());
    return;
  end if;

  if was_main then
    -- The old main first, so the one-main index never sees two.
    update public.shops set is_main = false where id = shop;
    update public.shops set is_main = true where id = heir;
  end if;
  delete from public.shops where id = shop and workspace_id = business;
end;
$$;

-- ── The currencies the business trades ──────────────────────────────────────
-- `base`: what totals and profit are counted in; one of `traded`.
-- `traded`: every currency the business trades, in the order shown.
-- `new_accounts`: [ { "name", "type", "currency", "provider"? } ], for the
--   currencies just added; each goes into every shop that doesn't already
--   have that account (same type, currency and provider), opening at 0.

create function public.set_currencies(base text, traded text[], new_accounts jsonb default '[]')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  business uuid := public.my_workspace();
  before text[];
  account jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if business is null then
    raise exception 'finish setup first' using errcode = '22023';
  end if;
  if traded is null or cardinality(traded) not between 1 and 30
     or exists (select 1 from unnest(traded) c where c is null or c !~ '^[A-Z]{3}$')
     or (select count(distinct c) from unnest(traded) c) <> cardinality(traded) then
    raise exception 'the currencies traded: 1 to 30 three-letter codes, each once' using errcode = '22023';
  end if;
  if base is null or not base = any (traded) then
    raise exception 'the base currency must be one that is traded' using errcode = '22023';
  end if;

  select currencies into before from public.workspaces where id = business for update;
  update public.workspaces set base_currency = base, currencies = traded where id = business;

  -- Accounts for the currencies just added, in every shop.
  for account in select * from jsonb_array_elements(coalesce(new_accounts, '[]'::jsonb)) loop
    if not (account ->> 'currency') = any (traded) then
      raise exception 'account currency % is not traded', account ->> 'currency' using errcode = '22023';
    end if;
    if (account ->> 'type') is null or not (account ->> 'type') in ('cash', 'mobile_money', 'bank') then
      raise exception 'account type % is not known', account ->> 'type' using errcode = '22023';
    end if;
    insert into public.accounts (shop_id, name, type, currency, provider, opening_amount)
    select s.id, btrim(account ->> 'name'), account ->> 'type', account ->> 'currency', nullif(btrim(account ->> 'provider'), ''), 0
    from public.shops s
    where s.workspace_id = business
      and not exists (
        select 1 from public.accounts a
        where a.shop_id = s.id
          and a.currency = account ->> 'currency'
          and a.type = account ->> 'type'
          and coalesce(a.provider, '') = coalesce(nullif(btrim(account ->> 'provider'), ''), '')
      );
  end loop;

  -- No longer traded: its accounts archived (kept, records and all).
  update public.accounts a
  set archived = true
  from public.shops s
  where a.shop_id = s.id and s.workspace_id = business
    and not a.archived and not a.currency = any (traded);

  -- Traded again: the accounts it had come back.
  update public.accounts a
  set archived = false
  from public.shops s
  where a.shop_id = s.id and s.workspace_id = business
    and a.archived and a.currency = any (traded) and not a.currency = any (before);
end;
$$;

revoke execute on function public.set_currencies(text, text[], jsonb) from public, anon;
grant execute on function public.set_currencies(text, text[], jsonb) to authenticated;
