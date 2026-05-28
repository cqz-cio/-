import { ConflictException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthResult, AuthUser, LoginInput, PublicUser, RegisterInput } from "./auth.types";
import { PasswordService } from "./password.service";
import { TokenService } from "./token.service";
import { USER_REPOSITORY, UserRepository } from "./user.repository";

@Injectable()
export class AuthService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = this.normalizeEmail(input.email);
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictException("该邮箱已注册");
    }

    const user = await this.users.create({
      email,
      passwordHash: this.passwords.hash(input.password),
      name: input.name,
    });

    return this.createAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = this.normalizeEmail(input.email);
    const user = await this.users.findByEmail(email);

    if (!user || !this.passwords.verify(input.password, user.passwordHash)) {
      throw new UnauthorizedException("邮箱或密码错误");
    }

    return this.createAuthResult(user);
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException("登录已失效");
    }

    return this.toPublicUser(user);
  }

  private createAuthResult(user: AuthUser): AuthResult {
    return {
      accessToken: this.tokens.signAccessToken({
        sub: user.id,
        email: user.email,
      }),
      tokenType: "Bearer",
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: AuthUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
