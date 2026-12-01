# Hay delivery request

A small Next.js app where a customer asks Farmers Direct Hay and Feed for a hay
delivery and sees their delivery fee, or why the order does not qualify yet.
Each request is saved in Supabase.

This is a developer test. The ZIP codes and mileages are sample data from the
test brief, not real distances.

## What it does

| ZIP is... | Order is... | Customer sees | Saved as |
| --- | --- | --- | --- |
| Zone 1 (0 to 25.0 road miles) | at or over the minimum | Delivery fee $40 | `qualified` |
| Zone 2 (over 25.0 to 40.0) | at or over the minimum | Delivery fee $55 | `qualified` |
| Zone 1 or 2 | under the minimum | How many more bales they need | `below_minimum` |
| Over 40.0 road miles | any size | "Call for a custom quote: (352) 528-1255" | `custom_quote` |
| Not in the ZIP list | any size | Call for a quote | `unknown_zip` |

Minimums: Zone 1 is 10 three-string or 15 two-string bales. Zone 2 is 25
three-string or 40 two-string bales. One bale type per request.

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4
- Supabase (Postgres with Row Level Security), called from a server action
- Zod for server-side validation
- Vitest for tests, with PGlite (Postgres in WebAssembly) for the RLS tests

## Run it locally

You need Node.js 22.12 or newer and a free Supabase project.

1. Install dependencies.

   ```bash
   npm install
   ```

2. Create the table. In the Supabase dashboard, open **SQL Editor**, paste the
   contents of `supabase/migrations/20261201000000_create_delivery_requests.sql`
   and run it. (With the Supabase CLI linked to the project, `supabase db push`
   does the same.)

3. Add your project's settings. Copy `.env.example` to `.env.local` and fill in
   the two values from **Project Settings > API Keys**.

   ```bash
   cp .env.example .env.local
   ```

   Use the publishable key. Never put the secret or `service_role` key in this app.

4. Start the app and open http://localhost:3000.

   ```bash
   npm run dev
   ```

Try these to see every outcome:

| ZIP | Bales | Result |
| --- | --- | --- |
| 32696 | 10 three-string | $40 (Zone 1) |
| 32621 | 9 three-string | 1 more bale needed (25.0 miles is still Zone 1) |
| 32669 | 25 three-string | $55 (25.1 miles is Zone 2) |
| 34470 | 40 two-string | $55 (40.0 miles is still Zone 2) |
| 32601 | any | Call for a custom quote (40.1 miles) |
| 90210 | any | Call for a quote (ZIP not in the list) |

## Tests

```bash
npm test          # all tests, once
npm run test:watch
npm run typecheck
npm run lint
```

The tests need no Supabase project and no network.

| File | What it covers |
| --- | --- |
| `tests/rules.test.ts` | Zones, inclusive boundaries, fees, minimums per bale type, unknown ZIPs |
| `tests/validation.test.ts` | Server-side validation of every field, phone formats |
| `tests/submit-action.test.ts` | The server action: what is saved, that the fee is worked out on the server, and that a failed save is never shown as success |
| `tests/rls.test.ts` | The real migration, run in an in-memory Postgres, checked as the `anon`, signed-in and staff roles |

`tests/rls.test.ts` creates stand-ins for the roles and `auth.jwt()` that a
Supabase project already has. It tests the SQL in the migration, not Supabase
itself, so repeat the checks below on your own project.

## Security rules

Row Level Security is on for `delivery_requests`.

| Who | Insert | Read | Update / delete |
| --- | --- | --- | --- |
| Public (`anon`) | Yes | No | No |
| Signed in, not staff | Yes | No rows | No |
| Signed in, `app_metadata.role = "staff"` | Yes | Yes | No |

- The staff role is read from `app_metadata`, which only the service role can
  change. It is never read from `user_metadata`, which users can edit themselves.
- The public can only insert the form columns. They cannot set `id` or
  `created_at`.
- Check constraints repeat the validation in the database, because the
  publishable key lets anyone call the Supabase API directly and skip the app.

### Give a user the staff role

Create the user in **Authentication > Users**, then run this in the SQL editor:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "staff"}'::jsonb
where email = 'staff@example.com';
```

The user has to sign in again to get a token with the new role.

### Check the rules on your own project

Run each block in the SQL editor. `rollback` means nothing is kept.

```sql
-- 1. The public cannot read. Expect: permission denied for table delivery_requests
begin;
set local role anon;
select * from public.delivery_requests;
rollback;

-- 2. A signed-in user without the staff role reads nothing. Expect: 0
begin;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","app_metadata":{}}';
select count(*) from public.delivery_requests;
rollback;

-- 3. Staff can read. Expect: the number of requests saved so far
begin;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","app_metadata":{"role":"staff"}}';
select count(*) from public.delivery_requests;
rollback;
```

Then submit the form once and confirm the new row appears in **Table Editor**.

## Where things are

```
src/lib/delivery/rules.ts        Zones, fees, minimums and getDeliveryQuote(). Pure functions.
src/lib/delivery/zip-miles.ts    The five sample ZIP codes and their road miles.
src/lib/delivery/validation.ts   Server-side validation and phone normalization.
src/lib/supabase/                The only code that talks to Supabase. Server only.
src/app/actions.ts               Server action: validate, quote, save, respond.
src/app/_components/             The form and the result the customer sees.
supabase/migrations/             The table, grants and RLS policies.
tests/                           Vitest tests.
```

## Decisions and assumptions

These are not spelled out in the brief. Each is easy to change.

- **Every valid request is saved, including ones that do not qualify.** The
  `outcome` column says which kind it is. The store can then follow up on
  small orders and far-away customers. If only qualifying requests should be
  saved, it is a one-line check in `src/app/actions.ts`.
- **The fee is worked out on the server.** The browser never sends a fee. The
  saved `zone` and `fee_cents` are a snapshot of the rules at submit time.
- **A sanity cap of 10,000 bales per request.** The brief only says "1 or more".
- **"Valid US phone number"** means 10 digits with an optional +1, where the area
  code and exchange both start with 2 to 9. Numbers are stored as `+13525281255`.
- **Unknown ZIPs get "Call for a quote"** with the store number, per the brief.
- **The below-minimum message mentions store pickup with no minimum.** That is
  from the client's public delivery page, not from the brief.
- **Supabase is only called from the server**, so the project URL and key are
  not in the browser bundle at all.

## Not built

- No staff page. The brief says an RLS read policy is enough.
- No spam protection (rate limit, CAPTCHA or honeypot). A public insert form
  needs one before going live.
- No deploy. The brief says running locally is enough.
- Other rules on the client's delivery page (next-day cutoff, feed riding along
  with hay, container orders) are outside this brief.

## Known limits

- Because the public may insert, someone calling the Supabase API directly
  could save a row whose `zone` and `fee_cents` do not match its ZIP. The
  database checks the shape of each row but does not know the ZIP mileages.
  Staff should treat the ZIP, bale type and count as the source of truth. A fix
  would be to work out the quote in the database, or to insert through a
  server-only function.
