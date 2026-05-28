import { Inject, Injectable, Optional, UnauthorizedException } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AccessTokenPayload } from "./auth.types";

export const TOKEN_SECRET = "TOKEN_SECRET";

@Injectable()
export class TokenService {
  constructor(
    @Optional()
    @Inject(TOKEN_SECRET)
    private readonly secret = process.env.JWT_SECRET ?? "dev-secret-change-me",
  ) {
    if (process.env.NODE_ENV === "production" && (!this.secret || this.secret === "dev-secret-change-me")) {
      throw new Error("JWT_SECRET must be configured with a production secret");
    }
  }

  signAccessToken(payload: Omit<AccessTokenPayload, "exp">, ttlSeconds = 3600): string {
    const header = {
      alg: "HS256",
      typ: "JWT",
    };
    const body: AccessTokenPayload = {
      ...payload,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    };

    const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
    const encodedBody = this.base64UrlEncode(JSON.stringify(body));
    const signature = this.sign(`${encodedHeader}.${encodedBody}`);

    return `${encodedHeader}.${encodedBody}.${signature}`;
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new UnauthorizedException("Invalid token");
    }

    const [header, body, signature] = parts;
    const expectedSignature = this.sign(`${header}.${body}`);
    if (!this.equal(signature, expectedSignature)) {
      throw new UnauthorizedException("Invalid token signature");
    }

    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AccessTokenPayload;
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException("Token expired");
    }

    return payload;
  }

  private sign(value: string): string {
    return createHmac("sha256", this.secret).update(value).digest("base64url");
  }

  private base64UrlEncode(value: string): string {
    return Buffer.from(value, "utf8").toString("base64url");
  }

  private equal(value: string, expected: string): boolean {
    const valueBuffer = Buffer.from(value);
    const expectedBuffer = Buffer.from(expected);
    return valueBuffer.length === expectedBuffer.length && timingSafeEqual(valueBuffer, expectedBuffer);
  }
}
