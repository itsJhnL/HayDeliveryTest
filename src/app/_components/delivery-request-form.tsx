"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitDeliveryRequest } from "@/app/actions";
import { INITIAL_FORM_STATE, type FormState } from "@/app/form-state";
import { BALE_TYPES, STORE_PHONE, STORE_PHONE_HREF } from "@/lib/delivery/rules";
import { MAX_NAME_LENGTH, type DeliveryRequestField } from "@/lib/delivery/validation";
import { BaleIcon } from "./bale-icon";
import { QuoteResult } from "./quote-result";

/** Order the fields appear in, used to focus the first one with an error. */
const FIELD_ORDER: DeliveryRequestField[] = ["name", "phone", "zip", "baleType", "baleCount"];

/** 16px text stops iOS zooming in on focus; 48px height is an easy thumb target. */
const INPUT_CLASS =
  "mt-1 block h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink " +
  "placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-twine aria-invalid:border-alert";

const BUTTON_CLASS =
  "h-13 w-full rounded-lg px-4 text-base font-semibold focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-twine";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-alert">
      {message}
    </p>
  );
}

export function DeliveryRequestForm() {
  const [state, formAction, pending] = useActionState(submitDeliveryRequest, INITIAL_FORM_STATE);
  // The saved result the customer has closed to get back to the form.
  const [closedResult, setClosedResult] = useState<FormState | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const showResult = state.status === "saved" && state !== closedResult;
  const errors = state.status === "invalid" ? state.fieldErrors : {};
  const values = state.status === "idle" ? null : state.values;

  // After each response, move focus to what changed so phone and screen-reader
  // users are not left at the bottom of the page wondering what happened.
  useEffect(() => {
    if (state.status === "saved") {
      resultRef.current?.focus();
    } else if (state.status === "invalid") {
      const first = FIELD_ORDER.find((field) => state.fieldErrors[field]);
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }, [state]);

  if (showResult) {
    const belowMinimum = state.quote.outcome === "below_minimum";
    return (
      <div
        ref={resultRef}
        tabIndex={-1}
        role="status"
        className="rounded-2xl border border-line bg-white p-5 outline-none"
      >
        <QuoteResult quote={state.quote} order={state.order} />
        <button
          type="button"
          onClick={() => setClosedResult(state)}
          className={`${BUTTON_CLASS} mt-6 border border-pine bg-white text-pine`}
        >
          {belowMinimum ? "Change my order" : "Start another request"}
        </button>
      </div>
    );
  }

  // After "Change my order" the form keeps the customer's answers so they only
  // fix the bale count. After any other saved result it starts empty.
  const keepValues =
    state.status !== "saved" || state.quote.outcome === "below_minimum" ? values : null;

  return (
    <form
      ref={formRef}
      action={formAction}
      className="rounded-2xl border border-line bg-white p-5"
    >
      {state.status === "error" && (
        <div role="alert" className="mb-5 rounded-lg bg-alert-wash p-4 text-alert">
          <p className="font-semibold">Your request was not sent.</p>
          <p className="mt-1">
            Something went wrong on our side. Try again, or call{" "}
            <a href={STORE_PHONE_HREF} className="font-semibold whitespace-nowrap underline">
              {STORE_PHONE}
            </a>
            .
          </p>
        </div>
      )}

      <div className="space-y-5">
        <div>
          <label htmlFor="name" className="font-semibold">
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            required
            maxLength={MAX_NAME_LENGTH}
            defaultValue={keepValues?.name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "name-error" : undefined}
            className={INPUT_CLASS}
          />
          <FieldError id="name-error" message={errors.name} />
        </div>

        <div>
          <label htmlFor="phone" className="font-semibold">
            Phone number
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            required
            placeholder="(352) 555-0134"
            defaultValue={keepValues?.phone}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? "phone-hint phone-error" : "phone-hint"}
            className={INPUT_CLASS}
          />
          <p id="phone-hint" className="mt-1 text-sm text-muted">
            We call this number to confirm your delivery.
          </p>
          <FieldError id="phone-error" message={errors.phone} />
        </div>

        <div>
          <label htmlFor="zip" className="font-semibold">
            Delivery ZIP code
          </label>
          <input
            id="zip"
            name="zip"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            enterKeyHint="next"
            required
            pattern="[0-9]{5}"
            maxLength={5}
            title="5-digit ZIP code"
            defaultValue={keepValues?.zip}
            aria-invalid={errors.zip ? true : undefined}
            aria-describedby={errors.zip ? "zip-error" : undefined}
            className={`${INPUT_CLASS} max-w-40`}
          />
          <FieldError id="zip-error" message={errors.zip} />
        </div>

        <fieldset aria-describedby={errors.baleType ? "baleType-error" : undefined}>
          <legend className="font-semibold">Bale type</legend>
          <div className="mt-1 grid grid-cols-2 gap-3">
            {BALE_TYPES.map((baleType) => (
              <label
                key={baleType}
                className={
                  "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 " +
                  "rounded-lg border border-line bg-white p-3 text-center font-medium " +
                  "has-checked:border-pine has-checked:bg-hay-wash has-checked:ring-2 " +
                  "has-checked:ring-pine has-focus-visible:outline-2 " +
                  "has-focus-visible:outline-offset-2 has-focus-visible:outline-twine"
                }
              >
                <input
                  type="radio"
                  name="baleType"
                  value={baleType}
                  required
                  defaultChecked={keepValues?.baleType === baleType}
                  className="sr-only"
                />
                <BaleIcon strings={baleType === "2-string" ? 2 : 3} />
                {baleType}
              </label>
            ))}
          </div>
          <FieldError id="baleType-error" message={errors.baleType} />
        </fieldset>

        <div>
          <label htmlFor="baleCount" className="font-semibold">
            Number of bales
          </label>
          <input
            id="baleCount"
            name="baleCount"
            // Text with a numeric keypad, not type="number": no spinner, no
            // accidental scroll-wheel changes, and "e" or "." cannot be typed in.
            type="text"
            inputMode="numeric"
            enterKeyHint="send"
            required
            pattern="[0-9]+"
            maxLength={6}
            title="Whole number of bales, 1 or more"
            defaultValue={keepValues?.baleCount}
            aria-invalid={errors.baleCount ? true : undefined}
            aria-describedby={errors.baleCount ? "baleCount-error" : undefined}
            className={`${INPUT_CLASS} max-w-40`}
          />
          <FieldError id="baleCount-error" message={errors.baleCount} />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`${BUTTON_CLASS} mt-6 bg-pine text-white hover:bg-pine-dark disabled:opacity-70`}
      >
        {pending ? "Sending your request…" : "Send request and see my fee"}
      </button>
      <p className="mt-3 text-center text-sm text-muted">No payment is taken online.</p>
    </form>
  );
}
