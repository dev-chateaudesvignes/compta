import { describe, expect, it } from "vitest";
import { baseAirtable, modeAirtable } from "./base";

const bases = { AIRTABLE_BASE_ID: "appTravail", AIRTABLE_BASE_ID_TEST: "appTest" };

describe("base Airtable selon AIRTABLE_MODE", () => {
  it("normal ou absent : base de travail", () => {
    expect(baseAirtable(bases)).toBe("appTravail");
    expect(baseAirtable({ ...bases, AIRTABLE_MODE: "" })).toBe("appTravail");
    expect(baseAirtable({ ...bases, AIRTABLE_MODE: "normal" })).toBe("appTravail");
  });
  it("test : base de test", () => {
    expect(modeAirtable({ AIRTABLE_MODE: " Test " })).toBe("test");
    expect(baseAirtable({ ...bases, AIRTABLE_MODE: "test" })).toBe("appTest");
  });
  it("jamais de repli sur la base de travail", () => {
    expect(() => baseAirtable({ ...bases, AIRTABLE_MODE: "tset" })).toThrow("AIRTABLE_MODE");
    expect(() => baseAirtable({ AIRTABLE_BASE_ID: "appTravail", AIRTABLE_MODE: "test" })).toThrow("manquant");
    expect(() => baseAirtable({ AIRTABLE_BASE_ID: "a", AIRTABLE_BASE_ID_TEST: "a", AIRTABLE_MODE: "test" })).toThrow("base de travail");
  });
});
