# Hay delivery request

Customer-facing form for Farmers Direct Hay and Feed: enter an order, see the
delivery fee or why the order does not qualify, and save the request in
Supabase. Next.js 16 App Router, TypeScript, Tailwind 4, Supabase, Vitest.

@AGENTS.md

## Commands

- `npm run dev` runs the app at http://localhost:3000
- `npm test` runs all tests once (no network or Supabase project needed)
- `npm run typecheck` and `npm run lint`
- `npm run build` makes a production build

Run test, typecheck and lint before calling any change done.

## Where things go

- `src/lib/delivery/rules.ts`: zones, fees, minimums. Pure functions only. No
  network, database, dates or environment variables in this file.
- `src/lib/delivery/validation.ts`: all server-side input validation.
- `src/lib/supabase/`: the only place that talks to Supabase. Server only.
- `src/app/actions.ts`: the server action. Validate, quote, save, respond.
- `supabase/migrations/`: schema, grants and RLS policies. Add a new file for
  each change. Do not edit a migration that has already been applied.

## Rules for this repo

Business rules
- A change to zones, fees, minimums or boundaries needs a test in
  `tests/rules.test.ts` in the same change. Boundaries are inclusive: 25.0
  miles is Zone 1 and 40.0 miles is Zone 2.
- One bale type per request. Never combine types to reach a minimum.
- The fee is worked out on the server. Never read a fee, zone or outcome from
  the browser.

Security
- Never use the Supabase secret or `service_role` key in this app. The insert
  must go through Row Level Security with the publishable key.
- Never turn off Row Level Security or loosen a policy to make something work.
  Find out why the query fails and fix that. If a policy has to change, say so
  and add a test in `tests/rls.test.ts`.
- Staff access is decided by `app_metadata.role`. Never use `user_metadata` in
  a policy.
- Do not add `.select()` after the public insert. The public cannot read rows
  back, so the insert would fail.
- Do not read, print or edit `.env*` files other than `.env.example`. Never put
  a real key in code, tests, docs or commit messages.
- Do not log customer names or phone numbers.

Validation
- Validate on the server. HTML attributes on the form are a convenience only.
- Keep the app validation and the database check constraints in step.

UI
- Phone first. One column, inputs at least 48px tall with 16px text, the right
  keyboard for each field (`type="tel"`, `inputMode="numeric"`).
- Only tell the customer a request was sent after the database confirms the save.
- Plain words. Say what happened and what to do next.

Scope
- Keep it small. No new dependencies, pages or features without asking first.
