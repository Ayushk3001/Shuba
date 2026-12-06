import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import { hashSessionToken } from "../src/lib/auth/session";
import { buildCsv, escapeCsvCell } from "../src/lib/utils/csv";
import { formatINR, roundMoney } from "../src/lib/utils/format";

describe("Authentication & Utility Helpers", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("Shubha@2026!");
    expect(hash).not.toBe("Shubha@2026!");
    expect(await verifyPassword("Shubha@2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("deterministically hashes session tokens with HMAC-SHA256", () => {
    const h1 = hashSessionToken("sample-token-123");
    const h2 = hashSessionToken("sample-token-123");
    const h3 = hashSessionToken("different-token");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1.length).toBe(64);
  });

  it("safely escapes CSV cells against formula injection and commas", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("Hamper, Deluxe")).toBe('"Hamper, Deluxe"');
    const csv = buildCsv(["Name", "Amount"], [["Diwali Hamper", 2500]]);
    expect(csv).toBe("Name,Amount\r\nDiwali Hamper,2500");
  });

  it("formats INR currency and rounds money accurately", () => {
    expect(roundMoney(12.345)).toBe(12.35);
    expect(formatINR(125000)).toContain("1,25,000.00");
  });
});
