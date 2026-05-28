import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";
import { PasswordService } from "./password.service";
import { PrismaUserRepository } from "./prisma-user.repository";
import { TOKEN_SECRET, TokenService } from "./token.service";
import { InMemoryUserRepository, USER_REPOSITORY } from "./user.repository";
import { PrismaModule } from "../prisma/prisma.module";

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    PasswordService,
    TokenService,
    InMemoryUserRepository,
    PrismaUserRepository,
    {
      provide: TOKEN_SECRET,
      useFactory: () => process.env.JWT_SECRET ?? "dev-secret-change-me",
    },
    {
      provide: USER_REPOSITORY,
      useFactory: (memoryRepository: InMemoryUserRepository, prismaRepository: PrismaUserRepository) => {
        return process.env.AUTH_REPOSITORY === "prisma" ? prismaRepository : memoryRepository;
      },
      inject: [InMemoryUserRepository, PrismaUserRepository],
    },
  ],
  exports: [AuthService, AuthGuard, TokenService, USER_REPOSITORY],
})
export class AuthModule {}
