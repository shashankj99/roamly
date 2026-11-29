import { scrypt, timingSafeEqual } from "node:crypto";

const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function deriveStaffPassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function matchesStaffPassword(password: string, salt: string, hash: string) {
  const expected = Buffer.from(hash, "hex");
  const key = await deriveStaffPassword(password, salt);
  return expected.length === key.length && timingSafeEqual(expected, key);
}
