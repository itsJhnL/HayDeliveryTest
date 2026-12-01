-- Hay delivery requests from the public website form.
--
-- Access model:
--   * Anyone (signed in or not) can INSERT a request.
--   * Only a signed-in user whose JWT has app_metadata.role = 'staff' can SELECT.
--   * Nobody can UPDATE or DELETE through the API: there is no grant and no policy.
--
-- To apply: paste into the Supabase SQL editor, or run `supabase db push`.

create table public.delivery_requests (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),

  -- What the customer entered. The app validates these first (src/lib/delivery/
  -- validation.ts); the checks below are the last line of defence, because the
  -- public key lets anyone call the API directly and skip the app.
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 100),
  phone         text not null check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  zip           text not null check (zip ~ '^[0-9]{5}$'),
  bale_type     text not null check (bale_type in ('2-string', '3-string')),
  bale_count    integer not null check (bale_count between 1 and 10000),

  -- What the server worked out at submit time (src/lib/delivery/rules.ts).
  -- A snapshot for staff, so a later rule change does not rewrite old requests.
  outcome       text not null check (outcome in ('qualified', 'below_minimum', 'custom_quote', 'unknown_zip')),
  zone          smallint check (zone in (1, 2)),
  fee_cents     integer check (fee_cents >= 0),

  -- A zone and fee exist exactly when the ZIP falls inside a delivery zone.
  constraint quote_matches_outcome check (
    (outcome in ('qualified', 'below_minimum') and zone is not null and fee_cents is not null)
    or
    (outcome in ('custom_quote', 'unknown_zip') and zone is null and fee_cents is null)
  )
);

comment on table public.delivery_requests is
  'Hay delivery requests from the public form. Public insert only; staff read only.';

alter table public.delivery_requests enable row level security;

-- Table privileges. Start from nothing so this works the same whether or not the
-- project auto-grants new tables to the API roles, then grant only what is needed.
revoke all on table public.delivery_requests from anon, authenticated;

-- Column-level insert: the public cannot choose their own id or backdate created_at.
grant insert (customer_name, phone, zip, bale_type, bale_count, outcome, zone, fee_cents)
  on table public.delivery_requests to anon, authenticated;

-- Signed-in users may attempt a select; the policy below decides which rows they get.
-- anon gets no select grant at all, so an anonymous read is refused outright.
grant select on table public.delivery_requests to authenticated;

-- "with check (true)" is deliberate: the brief says the public can insert.
-- The column checks above are what limit the data that can be written.
create policy "Public can submit delivery requests"
  on public.delivery_requests
  for insert
  to anon, authenticated
  with check (true);

-- The role is read from app_metadata, which only the service role can change.
-- user_metadata must never be used here: users can edit their own.
create policy "Staff can read delivery requests"
  on public.delivery_requests
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'staff');
