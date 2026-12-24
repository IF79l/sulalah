-- Local development only (supabase db reset). Accounts are made by signing in with a test
-- number from config.toml; the sample family is planted from the app or `pnpm seed:staging`,
-- because its names must be sealed on a device, never written here in plain text.

-- The launch prices (as launchPlanPrices in packages/domain/src/plans.ts), so the payment
-- sandbox has something to charge. The free plan has none. Staging sets them on the admin desk;
-- production gets them there once payments open.
update public.plans set price_monthly_halalas = 2000, price_annual_halalas = 19900 where id = 'large';
update public.plans set price_monthly_halalas = 5000, price_annual_halalas = 49900 where id = 'extended';
update public.plans set price_monthly_halalas = 15000, price_annual_halalas = 149900 where id = 'tribe';
