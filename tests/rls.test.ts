import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Runs the real migration in an in-memory Postgres (PGlite) and checks the
 * Row Level Security rules as each Supabase role.
 *
 * The roles and `auth.jwt()` below copy what a Supabase project already has,
 * so these tests cover the SQL in the migration, not Supabase itself. The
 * README has the checks to repeat against a real project.
 */

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

const SUPABASE_STAND_IN = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  -- Same source as Supabase: the JWT claims PostgREST puts in this setting.
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.jwt() to anon, authenticated;
`;

const VALID_ROW = {
  customer_name: "Dana Miller",
  phone: "+13525550134",
  zip: "32696",
  bale_type: "3-string",
  bale_count: 12,
  outcome: "qualified",
  zone: 1,
  fee_cents: 4000,
};

type Claims = Record<string, unknown>;
type Role = "anon" | "authenticated";

let db: PGlite;

/** Runs one statement as a Supabase API role with the given JWT claims, then resets. */
async function runAs(role: Role, claims: Claims, sql: string, params: unknown[] = []) {
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec(`set role ${role}`);
  try {
    return await db.query<Record<string, unknown>>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}

function insertSql(row: Record<string, unknown>, suffix = "") {
  const columns = Object.keys(row);
  const placeholders = columns.map((_, i) => `$${i + 1}`);
  return {
    sql: `insert into public.delivery_requests (${columns.join(", ")}) values (${placeholders.join(", ")}) ${suffix}`,
    params: Object.values(row),
  };
}

function insertAs(role: Role, claims: Claims, row: Record<string, unknown>, suffix = "") {
  const { sql, params } = insertSql(row, suffix);
  return runAs(role, claims, sql, params);
}

const STAFF: Claims = { role: "authenticated", app_metadata: { role: "staff" } };
const SIGNED_IN_CUSTOMER: Claims = { role: "authenticated", app_metadata: {} };
/** Anyone can write their own user_metadata, so this must NOT grant access. */
const FAKE_STAFF: Claims = {
  role: "authenticated",
  app_metadata: {},
  user_metadata: { role: "staff" },
};

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STAND_IN);
  for (const file of readdirSync(MIGRATIONS_DIR).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  // One row to read back, written as the public would write it.
  await insertAs("anon", {}, VALID_ROW);
});

afterAll(async () => {
  await db.close();
});

describe("public (anon) access", () => {
  it("can insert a request", async () => {
    const result = await insertAs("anon", {}, { ...VALID_ROW, customer_name: "Sam Ortiz" });
    expect(result.affectedRows).toBe(1);
  });

  it("cannot read requests", async () => {
    await expect(runAs("anon", {}, "select * from public.delivery_requests")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("cannot read a row back with insert ... returning", async () => {
    await expect(insertAs("anon", {}, VALID_ROW, "returning *")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("cannot update or delete requests", async () => {
    await expect(
      runAs("anon", {}, "update public.delivery_requests set fee_cents = 0"),
    ).rejects.toThrow(/permission denied/);
    await expect(runAs("anon", {}, "delete from public.delivery_requests")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("cannot choose its own id or created_at", async () => {
    await expect(
      insertAs("anon", {}, { ...VALID_ROW, created_at: "2020-01-01T00:00:00Z" }),
    ).rejects.toThrow(/permission denied/);
    await expect(
      insertAs("anon", {}, { ...VALID_ROW, id: "00000000-0000-0000-0000-000000000001" }),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("signed-in users without the staff role", () => {
  it("can insert a request", async () => {
    const result = await insertAs("authenticated", SIGNED_IN_CUSTOMER, VALID_ROW);
    expect(result.affectedRows).toBe(1);
  });

  it("read zero rows", async () => {
    const result = await runAs(
      "authenticated",
      SIGNED_IN_CUSTOMER,
      "select * from public.delivery_requests",
    );
    expect(result.rows).toHaveLength(0);
  });

  it("read zero rows even if they put role: staff in their own user_metadata", async () => {
    const result = await runAs(
      "authenticated",
      FAKE_STAFF,
      "select * from public.delivery_requests",
    );
    expect(result.rows).toHaveLength(0);
  });

  it("cannot update or delete requests", async () => {
    await expect(
      runAs("authenticated", SIGNED_IN_CUSTOMER, "update public.delivery_requests set zone = 2"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      runAs("authenticated", SIGNED_IN_CUSTOMER, "delete from public.delivery_requests"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("staff", () => {
  it("can read every request", async () => {
    const result = await runAs("authenticated", STAFF, "select * from public.delivery_requests");
    expect(result.rows.length).toBeGreaterThanOrEqual(1);
    expect(result.rows[0]).toMatchObject({ customer_name: "Dana Miller", fee_cents: 4000 });
  });

  it("cannot update or delete requests through the API", async () => {
    await expect(
      runAs("authenticated", STAFF, "update public.delivery_requests set fee_cents = 0"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      runAs("authenticated", STAFF, "delete from public.delivery_requests"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("column checks reject bad data sent straight to the API", () => {
  it.each([
    ["blank name", { customer_name: "   " }],
    ["name over 100 characters", { customer_name: "a".repeat(101) }],
    ["phone not in +1XXXXXXXXXX form", { phone: "(352) 555-0134" }],
    ["4-digit ZIP", { zip: "3269" }],
    ["unknown bale type", { bale_type: "4-string" }],
    ["zero bales", { bale_count: 0 }],
    ["negative bales", { bale_count: -5 }],
    ["more bales than the cap", { bale_count: 10001 }],
    ["unknown outcome", { outcome: "approved" }],
    ["zone 3", { zone: 3 }],
    ["negative fee", { fee_cents: -1 }],
    ["qualified without a fee", { fee_cents: null }],
    ["qualified without a zone", { zone: null }],
    ["custom quote with a fee", { outcome: "custom_quote", zone: null }],
    ["unknown ZIP with a zone", { outcome: "unknown_zip", fee_cents: null }],
  ])("%s", async (_label, change) => {
    await expect(insertAs("anon", {}, { ...VALID_ROW, ...change })).rejects.toThrow(
      /violates check constraint/,
    );
  });

  it.each([
    ["below minimum", { outcome: "below_minimum", bale_count: 3 }],
    ["custom quote", { outcome: "custom_quote", zone: null, fee_cents: null }],
    ["unknown ZIP", { outcome: "unknown_zip", zone: null, fee_cents: null }],
  ])("accepts a valid %s request", async (_label, change) => {
    const result = await insertAs("anon", {}, { ...VALID_ROW, ...change });
    expect(result.affectedRows).toBe(1);
  });
});
