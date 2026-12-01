import { z } from "zod";
import { BALE_TYPES, type BaleType } from "./rules";

/**
 * Server-side validation for a delivery request.
 *
 * The browser form has matching HTML attributes (required, pattern, min), but
 * those are only a convenience. This module is what the server action trusts.
 */

export const MAX_NAME_LENGTH = 100;
/** Not in the brief. A sanity cap so a typo cannot become a 2-billion-bale order. */
export const MAX_BALE_COUNT = 10_000;

/**
 * Turns common ways of writing a US number into one stored format, +1XXXXXXXXXX.
 * Returns null when the input is not a valid US (NANP) number: 10 digits, with
 * an optional leading 1 or +1, where the area code and the exchange both start
 * with 2-9. Letters, extensions and other characters are rejected, not stripped.
 */
export function normalizeUsPhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    digits = digits.slice(1);
  } else if (trimmed.startsWith("+")) {
    return null; // "+" must be followed by country code 1
  }

  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits}` : null;
}

/** Form fields arrive as strings; anything else (a file, a missing field) fails here. */
const text = (requiredMessage: string) => z.string({ error: requiredMessage }).trim();

const deliveryRequestSchema = z.object({
  name: text("Enter your name.")
    .min(1, "Enter your name.")
    .max(MAX_NAME_LENGTH, `Keep the name under ${MAX_NAME_LENGTH} characters.`),

  phone: text("Enter your phone number.")
    .min(1, "Enter your phone number.")
    .transform((value, ctx) => {
      const normalized = normalizeUsPhone(value);
      if (normalized === null) {
        ctx.addIssue({
          code: "custom",
          message: "Enter a valid US phone number, like (352) 555-0134.",
        });
        return z.NEVER;
      }
      return normalized;
    }),

  zip: text("Enter your ZIP code.")
    .min(1, "Enter your ZIP code.")
    .regex(/^\d{5}$/, "Enter a 5-digit ZIP code."),

  baleType: z.enum(BALE_TYPES, { error: "Choose 2-string or 3-string bales." }),

  baleCount: text("Enter the number of bales.")
    .min(1, "Enter the number of bales.")
    // Digits only: rejects "2.5", "-3", "1e3" and "ten" before any number parsing.
    .regex(/^\d+$/, "Enter a whole number of bales, 1 or more.")
    .transform((value, ctx) => {
      // Number() of a very long digit string is Infinity, which the cap below also catches.
      const count = Number(value);
      if (count < 1) {
        ctx.addIssue({ code: "custom", message: "Enter a whole number of bales, 1 or more." });
        return z.NEVER;
      }
      if (count > MAX_BALE_COUNT) {
        ctx.addIssue({
          code: "custom",
          message: `For more than ${MAX_BALE_COUNT.toLocaleString("en-US")} bales, call the store.`,
        });
        return z.NEVER;
      }
      return count;
    }),
});

export type DeliveryRequestField = keyof z.input<typeof deliveryRequestSchema>;
export type FieldErrors = Partial<Record<DeliveryRequestField, string>>;

export type DeliveryRequestInput = {
  name: string;
  /** Normalized to +1XXXXXXXXXX. */
  phone: string;
  zip: string;
  baleType: BaleType;
  baleCount: number;
};

export type ParseResult =
  | { ok: true; data: DeliveryRequestInput }
  | { ok: false; fieldErrors: FieldErrors };

/** Validates raw form values. Returns clean data, or one message per bad field. */
export function parseDeliveryRequest(raw: Record<string, unknown>): ParseResult {
  const result = deliveryRequestSchema.safeParse(raw);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const fieldErrors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as DeliveryRequestField;
    fieldErrors[field] ??= issue.message; // keep the first message per field
  }
  return { ok: false, fieldErrors };
}
