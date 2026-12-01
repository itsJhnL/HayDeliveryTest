import { describe, expect, it } from "vitest";
import {
  MAX_BALE_COUNT,
  normalizeUsPhone,
  parseDeliveryRequest,
} from "@/lib/delivery/validation";

const valid = {
  name: "Dana Miller",
  phone: "(352) 555-0134",
  zip: "32696",
  baleType: "3-string",
  baleCount: "12",
};

/** Parses `valid` with one field replaced and returns that field's error message, if any. */
function errorFor(field: keyof typeof valid, value: unknown): string | undefined {
  const result = parseDeliveryRequest({ ...valid, [field]: value });
  return result.ok ? undefined : result.fieldErrors[field];
}

describe("parseDeliveryRequest", () => {
  it("accepts a valid request and returns clean, typed data", () => {
    expect(parseDeliveryRequest({ ...valid, name: "  Dana Miller  ", zip: " 32696 " })).toEqual({
      ok: true,
      data: {
        name: "Dana Miller",
        phone: "+13525550134",
        zip: "32696",
        baleType: "3-string",
        baleCount: 12,
      },
    });
  });

  it("reports every missing field at once", () => {
    const result = parseDeliveryRequest({});
    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        name: "Enter your name.",
        phone: "Enter your phone number.",
        zip: "Enter your ZIP code.",
        baleType: "Choose 2-string or 3-string bales.",
        baleCount: "Enter the number of bales.",
      },
    });
  });

  it("ignores fields that are not part of the form, such as a fee sent by the client", () => {
    const result = parseDeliveryRequest({ ...valid, feeCents: "0", outcome: "qualified" });
    expect(result.ok && Object.keys(result.data).sort()).toEqual(
      ["baleCount", "baleType", "name", "phone", "zip"].sort(),
    );
  });

  describe("name", () => {
    it.each(["", "   ", null, undefined])("rejects %j", (value) => {
      expect(errorFor("name", value)).toBe("Enter your name.");
    });

    it("rejects a name over 100 characters", () => {
      expect(errorFor("name", "a".repeat(101))).toMatch(/under 100 characters/);
      expect(errorFor("name", "a".repeat(100))).toBeUndefined();
    });
  });

  describe("ZIP code", () => {
    it.each(["3269", "326966", "32696-1234", "3269a", "abcde", "32 696"])("rejects %j", (zip) => {
      expect(errorFor("zip", zip)).toBe("Enter a 5-digit ZIP code.");
    });

    it("accepts 5 digits, including a leading zero", () => {
      expect(errorFor("zip", "02134")).toBeUndefined();
    });
  });

  describe("bale type", () => {
    it.each(["2-string", "3-string"])("accepts %j", (baleType) => {
      expect(errorFor("baleType", baleType)).toBeUndefined();
    });

    it.each(["4-string", "3 string", "", null])("rejects %j", (baleType) => {
      expect(errorFor("baleType", baleType)).toBe("Choose 2-string or 3-string bales.");
    });
  });

  describe("number of bales", () => {
    it.each(["1", "15", "040", String(MAX_BALE_COUNT)])("accepts %j", (baleCount) => {
      expect(errorFor("baleCount", baleCount)).toBeUndefined();
    });

    it.each(["0", "-5", "2.5", "1e3", "ten", "12 bales", "١٢"])("rejects %j", (baleCount) => {
      expect(errorFor("baleCount", baleCount)).toBe("Enter a whole number of bales, 1 or more.");
    });

    it("rejects an empty value", () => {
      expect(errorFor("baleCount", "")).toBe("Enter the number of bales.");
    });

    it("rejects a number sent as a non-string (the form always sends strings)", () => {
      expect(errorFor("baleCount", 12)).toBe("Enter the number of bales.");
    });

    it("rejects more than the sanity cap", () => {
      expect(errorFor("baleCount", String(MAX_BALE_COUNT + 1))).toMatch(/call the store/);
      expect(errorFor("baleCount", "9".repeat(400))).toMatch(/call the store/);
    });
  });
});

describe("normalizeUsPhone", () => {
  it.each([
    "(352) 528-1255",
    "352-528-1255",
    "352.528.1255",
    "352 528 1255",
    "3525281255",
    "1 352 528 1255",
    "1-352-528-1255",
    "+1 352 528 1255",
    "+13525281255",
    "  (352) 528-1255  ",
  ])("normalizes %j to +13525281255", (input) => {
    expect(normalizeUsPhone(input)).toBe("+13525281255");
  });

  it.each([
    ["too short", "528-1255"],
    ["9 digits", "352-528-125"],
    ["11 digits not starting with 1", "2-352-528-1255"],
    ["12 digits", "1-352-528-12555"],
    ["area code starts with 0", "052-528-1255"],
    ["area code starts with 1", "152-528-1255"],
    ["exchange starts with 0", "352-028-1255"],
    ["exchange starts with 1", "352-128-1255"],
    ["non-US country code", "+44 20 7946 0958"],
    ["plus without country code 1", "+352 528 1255"],
    ["letters", "352-528-HAYS"],
    ["extension", "352-528-1255 ext 4"],
    ["empty", ""],
    ["punctuation only", "(---)"],
  ])("rejects %s: %j", (_label, input) => {
    expect(normalizeUsPhone(input)).toBeNull();
  });
});
