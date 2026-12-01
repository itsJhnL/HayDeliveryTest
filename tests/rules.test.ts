import { describe, expect, it } from "vitest";
import {
  DELIVERY_ZONES,
  findZone,
  formatFee,
  getDeliveryQuote,
  type BaleType,
} from "@/lib/delivery/rules";
import { ZIP_ROAD_MILES } from "@/lib/delivery/zip-miles";

describe("findZone: boundaries are inclusive", () => {
  it.each([
    [0, 1],
    [3.0, 1],
    [24.9, 1],
    [25.0, 1],
    [25.1, 2],
    [39.9, 2],
    [40.0, 2],
  ])("%s road miles is Zone %s", (miles, expectedZone) => {
    expect(findZone(miles)?.zone).toBe(expectedZone);
  });

  it.each([40.1, 41, 250])("%s road miles is past the last zone", (miles) => {
    expect(findZone(miles)).toBeNull();
  });
});

describe("zone fees and minimums match the brief", () => {
  it("Zone 1: $40, minimum 10 three-string or 15 two-string", () => {
    expect(DELIVERY_ZONES[0]).toEqual({
      zone: 1,
      maxMiles: 25,
      feeCents: 4000,
      minimumBales: { "3-string": 10, "2-string": 15 },
    });
  });

  it("Zone 2: $55, minimum 25 three-string or 40 two-string", () => {
    expect(DELIVERY_ZONES[1]).toEqual({
      zone: 2,
      maxMiles: 40,
      feeCents: 5500,
      minimumBales: { "3-string": 25, "2-string": 40 },
    });
  });
});

describe("sample ZIP data", () => {
  it("contains exactly the five ZIPs from the brief", () => {
    expect(ZIP_ROAD_MILES).toEqual({
      "32696": 3.0,
      "32621": 25.0,
      "32669": 25.1,
      "34470": 40.0,
      "32601": 40.1,
    });
  });
});

describe("getDeliveryQuote: each sample ZIP lands in the right zone", () => {
  // A large order so the minimum never gets in the way of the zone check.
  const order = { baleType: "3-string", baleCount: 100 } as const;

  it.each([
    ["32696", "3.0 miles", 1, 4000],
    ["32621", "exactly 25.0 miles", 1, 4000],
    ["32669", "25.1 miles", 2, 5500],
    ["34470", "exactly 40.0 miles", 2, 5500],
  ])("%s (%s) is Zone %s", (zip, _label, zone, feeCents) => {
    expect(getDeliveryQuote({ zip, ...order })).toMatchObject({
      outcome: "qualified",
      zone,
      feeCents,
    });
  });

  it("32601 (40.1 miles) is a custom quote, whatever the order size", () => {
    expect(getDeliveryQuote({ zip: "32601", ...order })).toEqual({ outcome: "custom_quote" });
    expect(getDeliveryQuote({ zip: "32601", baleType: "2-string", baleCount: 1 })).toEqual({
      outcome: "custom_quote",
    });
  });
});

describe("getDeliveryQuote: minimum order per zone and bale type", () => {
  const cases: Array<{ zip: string; zone: 1 | 2; baleType: BaleType; minimum: number }> = [
    { zip: "32696", zone: 1, baleType: "3-string", minimum: 10 },
    { zip: "32696", zone: 1, baleType: "2-string", minimum: 15 },
    { zip: "34470", zone: 2, baleType: "3-string", minimum: 25 },
    { zip: "34470", zone: 2, baleType: "2-string", minimum: 40 },
  ];

  describe.each(cases)("Zone $zone, $baleType (minimum $minimum)", ({ zip, baleType, minimum }) => {
    it("qualifies at exactly the minimum", () => {
      expect(getDeliveryQuote({ zip, baleType, baleCount: minimum })).toMatchObject({
        outcome: "qualified",
        minimumBales: minimum,
      });
    });

    it("qualifies above the minimum", () => {
      expect(getDeliveryQuote({ zip, baleType, baleCount: minimum + 1 }).outcome).toBe(
        "qualified",
      );
    });

    it("is 1 bale short at one under the minimum", () => {
      expect(getDeliveryQuote({ zip, baleType, baleCount: minimum - 1 })).toMatchObject({
        outcome: "below_minimum",
        minimumBales: minimum,
        balesShort: 1,
      });
    });

    it("reports how many more bales a 1-bale order needs", () => {
      expect(getDeliveryQuote({ zip, baleType, baleCount: 1 })).toMatchObject({
        outcome: "below_minimum",
        balesShort: minimum - 1,
      });
    });
  });

  it("still reports the zone fee when the order is below the minimum", () => {
    expect(getDeliveryQuote({ zip: "34470", baleType: "3-string", baleCount: 5 })).toEqual({
      outcome: "below_minimum",
      zone: 2,
      feeCents: 5500,
      minimumBales: 25,
      balesShort: 20,
    });
  });

  it("does not let a count that meets the other bale type's minimum qualify", () => {
    // 10 bales meets the 3-string minimum in Zone 1 but not the 2-string minimum.
    expect(getDeliveryQuote({ zip: "32696", baleType: "2-string", baleCount: 10 })).toMatchObject({
      outcome: "below_minimum",
      balesShort: 5,
    });
  });
});

describe("getDeliveryQuote: ZIPs not in the list", () => {
  it.each(["90210", "00000", "32697"])("%s is unknown", (zip) => {
    expect(getDeliveryQuote({ zip, baleType: "3-string", baleCount: 50 })).toEqual({
      outcome: "unknown_zip",
    });
  });

  it("does not treat inherited object keys as ZIP codes", () => {
    expect(
      getDeliveryQuote({ zip: "constructor", baleType: "3-string", baleCount: 50 }).outcome,
    ).toBe("unknown_zip");
  });
});

describe("formatFee", () => {
  it.each([
    [4000, "$40"],
    [5500, "$55"],
    [5550, "$55.50"],
  ])("%s cents is %s", (cents, expected) => {
    expect(formatFee(cents)).toBe(expected);
  });
});
