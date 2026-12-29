-- The plans as Faisal set them on 2026-12-22 and 2026-12-24, by people in the tree:
--   العائلة          up to 50     free, no time limit, the owner reviews alone
--   العائلة الكبيرة   up to 100    2 assistant reviewers
--   العائلة الممتدة   up to 500    5 assistant reviewers
--   القبيلة          above 500    up to 5,000 (larger by quote), 20 assistant reviewers
-- Every tree starts on the free plan. Prices stay empty in production until payments open;
-- the platform admin enters the launch prices (199 / 499 / 1,499 SAR a year) from /admin.
--
-- Run 20261224100000_plan_large.sql first. Safe to run more than once.

-- Ranks are unique, so move them out of the way before setting the new order.
update public.plans set rank = rank + 100 where rank < 100;

insert into public.plans (id, rank, max_persons, max_reviewers) values
  ('family', 1, 50, 0),
  ('large', 2, 100, 2),
  ('extended', 3, 500, 5),
  ('tribe', 4, 5000, 20)
on conflict (id) do update
  set rank = excluded.rank, max_persons = excluded.max_persons,
      max_reviewers = excluded.max_reviewers, updated_at = now();

-- The free plan is never sold, so it never carries a price.
update public.plans set price_monthly_halalas = null, price_annual_halalas = null
where id = 'family';
alter table public.plans drop constraint if exists plans_free_has_no_price;
alter table public.plans add constraint plans_free_has_no_price
  check (id <> 'family' or (price_monthly_halalas is null and price_annual_halalas is null));

-- Tell the API about the new plan straight away.
notify pgrst, 'reload schema';
