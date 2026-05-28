import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthenticatedRequest } from "./auth-request";
import { TokenService } from "./token.service";
import { USER_REPOSITORY, UserRepository } from "./user.repository";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request.headers.authorization);
    const payload = this.tokens.verifyAccessToken(token);
    const user = await this.users.findById(payload.sub);

    if (!user || user.status !== "active") {
      throw new UnauthorizedException("登录已失效");
    }

    request.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
    };
    return true;
  }

  private extractBearerToken(authorization: string | string[] | undefined): string {
    const value = Array.isArray(authorization) ? authorization[0] : authorization;
    if (!value?.startsWith("Bearer ")) {
      throw new UnauthorizedException("缺少登录令牌");
    }

    return value.slice("Bearer ".length).trim();
  }
}
