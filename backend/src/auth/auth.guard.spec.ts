import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { AuthGuard } from "./auth.guard";
import { TokenService } from "./token.service";
import { InMemoryUserRepository } from "./user.repository";

describe("AuthGuard", () => {
  function createContext(request: Record<string, unknown>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext;
  }

  it("attaches the authenticated user to the request", async () => {
    const users = new InMemoryUserRepository();
    const user = await users.create({
      email: "user@example.com",
      passwordHash: "hash",
      name: "User",
    });
    const tokens = new TokenService("test-secret");
    const guard = new AuthGuard(tokens, users);
    const request = {
      headers: {
        authorization: `Bearer ${tokens.signAccessToken({ sub: user.id, email: user.email })}`,
      },
    };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request).toMatchObject({
      user: {
        id: user.id,
        email: "user@example.com",
      },
    });
  });

  it("rejects requests without bearer tokens", async () => {
    const guard = new AuthGuard(new TokenService("test-secret"), new InMemoryUserRepository());

    await expect(
      guard.canActivate(
        createContext({
          headers: {},
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
