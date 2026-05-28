import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { InMemoryUserRepository } from "./user.repository";
import { PasswordService } from "./password.service";
import { TokenService } from "./token.service";

describe("AuthService", () => {
  function createService() {
    const users = new InMemoryUserRepository();
    const passwords = new PasswordService();
    const tokens = new TokenService("test-secret");
    const service = new AuthService(users, passwords, tokens);
    return { service, users };
  }

  it("registers a user, hashes the password, and returns an access token", async () => {
    const { service, users } = createService();

    const result = await service.register({
      email: "USER@Example.com",
      password: "StrongPass123",
      name: "User",
    });

    const stored = await users.findByEmail("user@example.com");
    expect(stored?.passwordHash).not.toBe("StrongPass123");
    expect(result.accessToken.split(".")).toHaveLength(3);
    expect(result.user).toEqual({
      id: stored?.id,
      email: "user@example.com",
      name: "User",
      status: "active",
    });
  });

  it("rejects duplicate registration by email", async () => {
    const { service } = createService();

    await service.register({
      email: "user@example.com",
      password: "StrongPass123",
      name: "User",
    });

    await expect(
      service.register({
        email: "USER@example.com",
        password: "StrongPass123",
        name: "User 2",
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("logs in with valid credentials", async () => {
    const { service } = createService();
    await service.register({
      email: "user@example.com",
      password: "StrongPass123",
      name: "User",
    });

    const result = await service.login({
      email: "user@example.com",
      password: "StrongPass123",
    });

    expect(result.user.email).toBe("user@example.com");
    expect(result.accessToken.split(".")).toHaveLength(3);
  });

  it("rejects invalid login credentials", async () => {
    const { service } = createService();

    await expect(
      service.login({
        email: "missing@example.com",
        password: "StrongPass123",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
