import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tests the server action end to end with a fake Supabase client: what gets
 * validated, what row gets written, and what the customer is told.
 */

const insert = vi.fn();
const from = vi.fn(() => ({ insert }));
const createClient = vi.fn(() => ({ from }));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const { submitDeliveryRequest } = await import("@/app/actions");
const { INITIAL_FORM_STATE } = await import("@/app/form-state");

function form(fields: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);
  return formData;
}

const VALID = {
  name: "Dana Miller",
  phone: "(352) 555-0134",
  zip: "32696",
  baleType: "3-string",
  baleCount: "12",
};

function submit(fields: Record<string, string>) {
  return submitDeliveryRequest(INITIAL_FORM_STATE, form(fields));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  insert.mockResolvedValue({ error: null });
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});

describe("submitDeliveryRequest", () => {
  it("saves a qualifying request and returns the fee", async () => {
    const state = await submit(VALID);

    expect(createClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "sb_publishable_test",
      expect.anything(),
    );
    expect(from).toHaveBeenCalledWith("delivery_requests");
    expect(insert).toHaveBeenCalledExactlyOnceWith({
      customer_name: "Dana Miller",
      phone: "+13525550134",
      zip: "32696",
      bale_type: "3-string",
      bale_count: 12,
      outcome: "qualified",
      zone: 1,
      fee_cents: 4000,
    });
    expect(state).toMatchObject({
      status: "saved",
      quote: { outcome: "qualified", zone: 1, feeCents: 4000 },
      order: { zip: "32696", baleType: "3-string", baleCount: 12 },
    });
  });

  it("works out the fee on the server and ignores one sent by the browser", async () => {
    await submit({
      ...VALID,
      zip: "34470",
      baleCount: "25",
      fee_cents: "0",
      feeCents: "0",
      zone: "1",
      outcome: "qualified",
      id: "00000000-0000-0000-0000-000000000001",
    });

    expect(insert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ outcome: "qualified", zone: 2, fee_cents: 5500 }),
    );
    expect(insert.mock.calls[0][0]).not.toHaveProperty("id");
  });

  it.each([
    ["below the minimum", { baleCount: "3" }, { outcome: "below_minimum", zone: 1, fee_cents: 4000 }],
    ["past 40 miles", { zip: "32601" }, { outcome: "custom_quote", zone: null, fee_cents: null }],
    ["an unknown ZIP", { zip: "90210" }, { outcome: "unknown_zip", zone: null, fee_cents: null }],
  ])("saves a request that is %s, with its outcome", async (_label, change, expectedRow) => {
    const state = await submit({ ...VALID, ...change });

    expect(insert).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(expectedRow));
    expect(state).toMatchObject({ status: "saved", quote: { outcome: expectedRow.outcome } });
  });

  it("rejects invalid input on the server and saves nothing", async () => {
    const state = await submit({ ...VALID, phone: "12345", zip: "3269", baleCount: "0" });

    expect(insert).not.toHaveBeenCalled();
    expect(state).toEqual({
      status: "invalid",
      values: { ...VALID, phone: "12345", zip: "3269", baleCount: "0" },
      fieldErrors: {
        phone: "Enter a valid US phone number, like (352) 555-0134.",
        zip: "Enter a 5-digit ZIP code.",
        baleCount: "Enter a whole number of bales, 1 or more.",
      },
    });
  });

  it("rejects an empty submission", async () => {
    const state = await submit({});

    expect(insert).not.toHaveBeenCalled();
    expect(state.status).toBe("invalid");
    expect(state.status === "invalid" && Object.keys(state.fieldErrors).sort()).toEqual(
      ["baleCount", "baleType", "name", "phone", "zip"].sort(),
    );
  });

  it("does not report success when the database rejects the insert", async () => {
    insert.mockResolvedValue({ error: { code: "42501", message: "permission denied" } });

    const state = await submit(VALID);

    expect(state).toEqual({ status: "error", values: VALID });
  });

  it("does not report success when Supabase is not configured", async () => {
    vi.stubEnv("SUPABASE_URL", "");

    const state = await submit(VALID);

    expect(createClient).not.toHaveBeenCalled();
    expect(state).toEqual({ status: "error", values: VALID });
  });

  it("does not write the customer's details to the server log on failure", async () => {
    insert.mockResolvedValue({ error: { code: "XX000", message: "boom" } });

    await submit(VALID);

    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("XX000");
    expect(logged).not.toContain("Dana");
    expect(logged).not.toContain("5550134");
  });
});
