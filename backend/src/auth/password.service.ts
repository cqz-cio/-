import { Injectable } from "@nestjs/common";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

@Injectable()
export class PasswordService {
  hash(password: string): string {
    const salt = randomBytes(16).toString("hex");
    const derived = scryptSync(password, salt, 64).toString("hex");
    return `scrypt$${salt}$${derived}`;
  }

  verify(password: string, storedHash: string): boolean {
    const [scheme, salt, hash] = storedHash.split("$");
    if (scheme !== "scrypt" || !salt || !hash) {
      return false;
    }

    const expected = Buffer.from(hash, "hex");
    const actual = scryptSync(password, salt, 64);

    if (expected.length !== actual.length) {
      return false;
    }

    return timingSafeEqual(expected, actual);
  }
}
