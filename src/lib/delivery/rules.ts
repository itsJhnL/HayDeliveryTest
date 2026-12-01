import { ZIP_ROAD_MILES } from "./zip-miles";

/**
 * Delivery rules for Farmers Direct Hay and Feed.
 *
 * Everything here is pure: no network, no database, no clock. The server
 * action calls `getDeliveryQuote` and the tests in `tests/rules.test.ts`
 * cover every zone, boundary and minimum.
 */

export const BALE_TYPES = ["2-string", "3-string"] as const;
export type BaleType = (typeof BALE_TYPES)[number];

/** Spelled out for sentences, where "40 2-string bales" is hard to read. */
export const BALE_TYPE_IN_WORDS: Record<BaleType, string> = {
  "2-string": "two-string",
  "3-string": "three-string",
};

export const STORE_PHONE = "(352) 528-1255";
export const STORE_PHONE_HREF = "tel:+13525281255";

export type DeliveryZone = {
  zone: 1 | 2;
  /** Upper bound in road miles, inclusive. The lower bound is the previous zone's upper bound. */
  maxMiles: number;
  feeCents: number;
  minimumBales: Record<BaleType, number>;
};

/** Ordered from nearest to farthest. `findZone` relies on this order. */
export const DELIVERY_ZONES: readonly DeliveryZone[] = [
  {
    zone: 1,
    maxMiles: 25,
    feeCents: 4000,
    minimumBales: { "3-string": 10, "2-string": 15 },
  },
  {
    zone: 2,
    maxMiles: 40,
    feeCents: 5500,
    minimumBales: { "3-string": 25, "2-string": 40 },
  },
];

export type DeliveryQuote =
  /** The order meets the zone minimum. */
  | { outcome: "qualified"; zone: 1 | 2; feeCents: number; minimumBales: number }
  /** The ZIP is deliverable but the order is under the zone minimum. */
  | {
      outcome: "below_minimum";
      zone: 1 | 2;
      feeCents: number;
      minimumBales: number;
      balesShort: number;
    }
  /** Known ZIP, more than 40 road miles out. The store quotes these by phone. */
  | { outcome: "custom_quote" }
  /** ZIP is not in our list, so we cannot tell how far it is. */
  | { outcome: "unknown_zip" };

export type DeliveryOutcome = DeliveryQuote["outcome"];

/**
 * Returns the zone for a distance, or null when it is past the last zone.
 * Boundaries are inclusive: exactly 25.0 miles is Zone 1, exactly 40.0 is Zone 2.
 */
export function findZone(roadMiles: number): DeliveryZone | null {
  return DELIVERY_ZONES.find((zone) => roadMiles <= zone.maxMiles) ?? null;
}

export type QuoteInput = {
  zip: string;
  baleType: BaleType;
  baleCount: number;
};

/**
 * Works out the delivery fee for an order, or why it does not qualify.
 * Expects input that has already been validated (see `validation.ts`).
 * One bale type per request: types are never combined to reach a minimum.
 */
export function getDeliveryQuote(
  { zip, baleType, baleCount }: QuoteInput,
  zipRoadMiles: Readonly<Record<string, number>> = ZIP_ROAD_MILES,
): DeliveryQuote {
  // Object.hasOwn so a ZIP can never match an inherited key such as "constructor".
  if (!Object.hasOwn(zipRoadMiles, zip)) {
    return { outcome: "unknown_zip" };
  }

  const zone = findZone(zipRoadMiles[zip]);
  if (!zone) {
    return { outcome: "custom_quote" };
  }

  const minimumBales = zone.minimumBales[baleType];
  const quote = { zone: zone.zone, feeCents: zone.feeCents, minimumBales };

  if (baleCount < minimumBales) {
    return { outcome: "below_minimum", ...quote, balesShort: minimumBales - baleCount };
  }
  return { outcome: "qualified", ...quote };
}

/** Formats cents as dollars: 4000 -> "$40", 5550 -> "$55.50". */
export function formatFee(feeCents: number): string {
  const dollars = feeCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}
