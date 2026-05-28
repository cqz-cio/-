import { PrismaUserRepository } from "./prisma-user.repository";
import { PrismaService } from "../prisma/prisma.service";

describe("PrismaUserRepository", () => {
  function createRepository() {
    const prisma = {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    } as unknown as PrismaService;

    return {
      prisma,
      repository: new PrismaUserRepository(prisma),
    };
  }

  it("creates users with normalized email and maps the persisted record", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.user, "create").mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      passwordHash: "hash",
      name: null,
      status: "active",
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const user = await repository.create({
      email: "USER@Example.com",
      passwordHash: "hash",
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: "user@example.com",
        passwordHash: "hash",
        name: null,
      },
    });
    expect(user).toMatchObject({
      id: "user-1",
      email: "user@example.com",
      passwordHash: "hash",
      name: null,
      status: "active",
    });
  });

  it("finds users by normalized email", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue(null);

    await expect(repository.findByEmail("USER@Example.com")).resolves.toBeNull();

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: {
        email: "user@example.com",
      },
    });
  });

  it("maps any non-disabled status to active", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      passwordHash: "hash",
      name: "User",
      status: "pending",
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(repository.findById("user-1")).resolves.toMatchObject({
      status: "active",
    });
  });
});
