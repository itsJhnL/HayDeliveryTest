import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { DeliveryQuote } from "@/lib/delivery/rules";
import type { DeliveryRequestInput } from "@/lib/delivery/validation";

/**
 * Saves a delivery request. Runs on the server only.
 *
 * Uses the publishable (anon) key, never the secret/service-role key, so the
 * insert goes through Row Level Security like any other public request.
 */
export async function saveDeliveryRequest(
  request: DeliveryRequestInput,
  quote: DeliveryQuote,
): Promise<{ ok: boolean }> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error("Supabase is not configured: set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
    return { ok: false };
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const inZone = quote.outcome === "qualified" || quote.outcome === "below_minimum";

  // No .select() after the insert: the public role is not allowed to read rows
  // back, so asking for the new row would make every insert fail.
  const { error } = await supabase.from("delivery_requests").insert({
    customer_name: request.name,
    phone: request.phone,
    zip: request.zip,
    bale_type: request.baleType,
    bale_count: request.baleCount,
    outcome: quote.outcome,
    zone: inZone ? quote.zone : null,
    fee_cents: inZone ? quote.feeCents : null,
  });

  if (error) {
    // Log the database error for us; never the customer's details.
    console.error("Saving the delivery request failed:", error.code, error.message);
    return { ok: false };
  }
  return { ok: true };
}
