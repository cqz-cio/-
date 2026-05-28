import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthUser } from "./auth.types";

export const USER_REPOSITORY = "USER_REPOSITORY";

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  name?: string;
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<AuthUser>;
  findByEmail(email: string): Promise<AuthUser | null>;
  findById(id: string): Promise<AuthUser | null>;
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly usersById = new Map<string, AuthUser>();
  private readonly usersByEmail = new Map<string, AuthUser>();

  async create(input: CreateUserInput): Promise<AuthUser> {
    const email = input.email.toLowerCase();
    const user: AuthUser = {
      id: randomUUID(),
      email,
      passwordHash: input.passwordHash,
      name: input.name ?? null,
      status: "active",
    };

    this.usersById.set(user.id, user);
    this.usersByEmail.set(user.email, user);
    return user;
  }

  async findByEmail(email: string): Promise<AuthUser | null> {
    return this.usersByEmail.get(email.toLowerCase()) ?? null;
  }

  async findById(id: string): Promise<AuthUser | null> {
    return this.usersById.get(id) ?? null;
  }
}
