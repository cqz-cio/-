import { SecretCryptoService } from "./secret-crypto.service";

describe("SecretCryptoService", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSecret = process.env.SMTP_SECRET_KEY;

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (originalSecret === undefined) {
      delete process.env.SMTP_SECRET_KEY;
    } else {
      process.env.SMTP_SECRET_KEY = originalSecret;
    }
  });

  it("encrypts and decrypts secrets without preserving plain text", () => {
    const service = new SecretCryptoService("12345678901234567890123456789012");

    const encrypted = service.encrypt("smtp-secret");

    expect(encrypted).not.toContain("smtp-secret");
    expect(service.decrypt(encrypted)).toBe("smtp-secret");
  });

  it("rejects missing SMTP secret in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.SMTP_SECRET_KEY;

    expect(() => new SecretCryptoService()).toThrow("SMTP_SECRET_KEY");
  });

  it("rejects the development SMTP secret in production", () => {
    process.env.NODE_ENV = "production";

    expect(() => new SecretCryptoService("dev-secret-change-me")).toThrow("SMTP_SECRET_KEY");
  });
});
