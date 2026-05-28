import { TokenService } from "./token.service";

describe("TokenService", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalJwtSecret = process.env.JWT_SECRET;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it("signs and verifies access tokens", () => {
    const service = new TokenService("test-secret");

    const token = service.signAccessToken({
      sub: "user-1",
      email: "user@example.com",
    });

    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);
    expect(service.verifyAccessToken(token)).toMatchObject({
      sub: "user-1",
      email: "user@example.com",
    });
  });

  it("rejects tokens signed with another secret", () => {
    const signer = new TokenService("secret-a");
    const verifier = new TokenService("secret-b");
    const token = signer.signAccessToken({
      sub: "user-1",
      email: "user@example.com",
    });

    expect(() => verifier.verifyAccessToken(token)).toThrow("Invalid token signature");
  });

  it("rejects the default JWT secret in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.JWT_SECRET;

    expect(() => new TokenService()).toThrow("JWT_SECRET");
    expect(() => new TokenService("dev-secret-change-me")).toThrow("JWT_SECRET");
  });
});
