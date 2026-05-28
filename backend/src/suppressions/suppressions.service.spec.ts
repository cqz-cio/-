import { SuppressionsService } from "./suppressions.service";

describe("SuppressionsService", () => {
  function createService() {
    const prisma = {
      unsubscribeEntry: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      blacklistEntry: {
        upsert: jest.fn(),
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    return {
      prisma,
      service: new SuppressionsService(prisma as any),
    };
  }

  it("adds unsubscribe emails normalized and idempotently for the current user", async () => {
    const { prisma, service } = createService();
    prisma.unsubscribeEntry.upsert.mockResolvedValue({ id: "u-1", email: "buyer@example.com" });

    await service.addUnsubscribe("user-1", { email: " Buyer@Example.com " });

    expect(prisma.unsubscribeEntry.upsert).toHaveBeenCalledWith({
      where: { userId_email: { userId: "user-1", email: "buyer@example.com" } },
      create: { userId: "user-1", email: "buyer@example.com", source: "manual" },
      update: {},
    });
  });

  it("adds blacklist emails normalized and idempotently for the current user", async () => {
    const { prisma, service } = createService();
    prisma.blacklistEntry.upsert.mockResolvedValue({ id: "b-1", email: "blocked@example.com" });

    await service.addBlacklist("user-2", { email: " Blocked@Example.com ", reason: "bad fit" });

    expect(prisma.blacklistEntry.upsert).toHaveBeenCalledWith({
      where: { userId_email: { userId: "user-2", email: "blocked@example.com" } },
      create: { userId: "user-2", email: "blocked@example.com", reason: "bad fit" },
      update: { reason: "bad fit" },
    });
  });

  it("lists and deletes suppressions only for the current user", async () => {
    const { prisma, service } = createService();
    prisma.unsubscribeEntry.findMany.mockResolvedValue([]);
    prisma.blacklistEntry.deleteMany.mockResolvedValue({ count: 1 });

    await service.listUnsubscribe("user-3");
    await service.removeBlacklist("user-3", " Target@Example.com ");

    expect(prisma.unsubscribeEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-3" } }),
    );
    expect(prisma.blacklistEntry.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-3", email: "target@example.com" },
    });
  });
});
