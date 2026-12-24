-- A fourth plan between the free one and the 500-person one: up to 100 people.
-- On its own because Postgres will not use a new enum value in the transaction that adds it.

alter type public.plan_id add value if not exists 'large' after 'family';
