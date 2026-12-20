import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

export function normalizeStudentName(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR");
}

export function validateStudentPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function hashStudentPin(pin: string): string {
  if (!validateStudentPin(pin)) {
    throw new Error("PIN 4-6 rakam olmalıdır.");
  }
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(pin, salt, KEY_LENGTH).toString("hex");
  return `scrypt$16384$8$1$${salt}$${derived}`;
}

export function verifyStudentPin(pin: string, storedHash: string | null): boolean {
  if (!validateStudentPin(pin) || !storedHash) return false;

  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, nRaw, rRaw, pRaw, salt, expectedHex] = parts;
  const n = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);

  if (![n, r, p].every(Number.isSafeInteger) || n < 16384 || r < 1 || p < 1) {
    return false;
  }

  try {
    const expected = Buffer.from(expectedHex, "hex");
    const actual = scryptSync(pin, salt, KEY_LENGTH, { N: n, r, p });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
