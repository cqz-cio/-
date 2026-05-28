import { Inject, Injectable, Optional } from "@nestjs/common";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const SECRET_CRYPTO_KEY = "SECRET_CRYPTO_KEY";

@Injectable()
export class SecretCryptoService {
  constructor(
    @Optional()
    @Inject(SECRET_CRYPTO_KEY)
    private readonly secret = process.env.SMTP_SECRET_KEY ?? "dev-secret-change-me",
  ) {
    if (process.env.NODE_ENV === "production" && (!this.secret || this.secret === "dev-secret-change-me")) {
      throw new Error("SMTP_SECRET_KEY must be configured with a production secret");
    }
  }

  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key(), iv);
    const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();

    return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
  }

  decrypt(value: string): string {
    const [version, iv, tag, encrypted] = value.split(".");
    if (version !== "v1" || !iv || !tag || !encrypted) {
      throw new Error("Invalid encrypted secret format");
    }

    const decipher = createDecipheriv("aes-256-gcm", this.key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encrypted, "base64url")),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  }

  private key() {
    return createHash("sha256").update(this.secret).digest();
  }
}
