import { en as mobileEn, ar as mobileAr } from "@/apps/mobile/lib/locales";
import webEn from "@/messages/en.json";
import webAr from "@/messages/ar.json";

// Recursively collect the dotted key paths of an object (ignoring leaf values).
function keyPaths(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object") return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return typeof v === "object" && v !== null ? keyPaths(v, path) : [path];
  });
}

function missingKeys(reference: unknown, candidate: unknown): string[] {
  const ref = new Set(keyPaths(reference));
  const cand = new Set(keyPaths(candidate));
  return [...ref].filter((k) => !cand.has(k));
}

// These guard against the i18n drift class of bug noted in CLAUDE.md, where the
// Arabic file fell out of sync with English and the UI rendered raw key names.
describe("mobile locale parity (lib/locales.ts)", () => {
  it("Arabic has every key English has", () => {
    expect(missingKeys(mobileEn, mobileAr)).toEqual([]);
  });

  it("English has every key Arabic has (no orphan AR keys)", () => {
    expect(missingKeys(mobileAr, mobileEn)).toEqual([]);
  });

  it("has no empty Arabic strings", () => {
    const empties = keyPaths(mobileAr).filter((path) => {
      const value = path
        .split(".")
        .reduce<any>((acc, key) => (acc == null ? acc : acc[key]), mobileAr);
      return typeof value === "string" && value.trim() === "";
    });
    expect(empties).toEqual([]);
  });
});

describe("web message parity (messages/*.json)", () => {
  it("Arabic has every key English has", () => {
    expect(missingKeys(webEn, webAr)).toEqual([]);
  });

  it("English has every key Arabic has (no orphan AR keys)", () => {
    expect(missingKeys(webAr, webEn)).toEqual([]);
  });
});
