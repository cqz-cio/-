import { Injectable } from "@nestjs/common";
import { AuthUser } from "./auth.types";
import { CreateUserInput, UserRepository } from "./user.repository";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUserInput): Promise<AuthUser> {
    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        name: input.name ?? null,
      },
    });

    return this.toAuthUser(user);
  }

  async findByEmail(email: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        email: email.toLowerCase(),
      },
    });

    return user ? this.toAuthUser(user) : null;
  }

  async findById(id: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
      },
    });

    return user ? this.toAuthUser(user) : null;
  }

  private toAuthUser(user: {
    id: string;
    email: string;
    passwordHash: string;
    name: string | null;
    status: string;
  }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      name: user.name,
      status: user.status === "disabled" ? "disabled" : "active",
    };
  }
}
