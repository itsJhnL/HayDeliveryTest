import type { BaleType, DeliveryQuote } from "@/lib/delivery/rules";
import type { DeliveryRequestField, FieldErrors } from "@/lib/delivery/validation";

/** What the customer typed, sent back so the form can be refilled after an error. */
export type FormValues = Record<DeliveryRequestField, string>;

export type FormState =
  | { status: "idle" }
  /** Validation failed. Nothing was saved. */
  | { status: "invalid"; values: FormValues; fieldErrors: FieldErrors }
  /** The input was fine but saving failed. Nothing was saved. */
  | { status: "error"; values: FormValues }
  /** Saved. `quote` is the fee, or the reason the order does not qualify yet. */
  | {
      status: "saved";
      values: FormValues;
      quote: DeliveryQuote;
      order: { zip: string; baleType: BaleType; baleCount: number };
    };

export const INITIAL_FORM_STATE: FormState = { status: "idle" };
