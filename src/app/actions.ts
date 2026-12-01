"use server";

import { getDeliveryQuote } from "@/lib/delivery/rules";
import { parseDeliveryRequest } from "@/lib/delivery/validation";
import { saveDeliveryRequest } from "@/lib/supabase/delivery-requests";
import type { FormState, FormValues } from "./form-state";

/**
 * Longest value we read from a field. Every valid value is far shorter, so
 * cutting here cannot turn a bad value into a good one; it only stops us
 * echoing a huge string back to the browser.
 */
const MAX_FIELD_LENGTH = 200;

/** Reads a field as text. A missing field or an uploaded file becomes "". */
function readField(formData: FormData, field: keyof FormValues): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.slice(0, MAX_FIELD_LENGTH) : "";
}

/**
 * Handles the delivery request form.
 *
 * A server action is a public endpoint: anyone can POST anything to it. So it
 * validates everything again here, works out the fee itself (the browser never
 * sends one), and reports success only after the database confirms the save.
 */
export async function submitDeliveryRequest(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values: FormValues = {
    name: readField(formData, "name"),
    phone: readField(formData, "phone"),
    zip: readField(formData, "zip"),
    baleType: readField(formData, "baleType"),
    baleCount: readField(formData, "baleCount"),
  };

  const parsed = parseDeliveryRequest(values);
  if (!parsed.ok) {
    return { status: "invalid", values, fieldErrors: parsed.fieldErrors };
  }

  const request = parsed.data;
  const quote = getDeliveryQuote(request);

  const saved = await saveDeliveryRequest(request, quote);
  if (!saved.ok) {
    return { status: "error", values };
  }

  return {
    status: "saved",
    values,
    quote,
    order: { zip: request.zip, baleType: request.baleType, baleCount: request.baleCount },
  };
}
