import { PasswordService } from "./password.service";

describe("PasswordService", () => {
  it("hashes passwords without storing the plain text", () => {
    const service = new PasswordService();

    const hash = service.hash("StrongPass123");

    expect(hash).not.toBe("StrongPass123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(service.verify("StrongPass123", hash)).toBe(true);
    expect(service.verify("WrongPass123", hash)).toBe(false);
  });
});
