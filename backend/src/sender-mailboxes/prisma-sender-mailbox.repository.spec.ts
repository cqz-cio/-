import { PrismaService } from "../prisma/prisma.service";
import { PrismaSenderMailboxRepository } from "./prisma-sender-mailbox.repository";

describe("PrismaSenderMailboxRepository", () => {
  function createRepository() {
    const prisma = {
      senderMailbox: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
    } as unknown as PrismaService;

    return {
      prisma,
      repository: new PrismaSenderMailboxRepository(prisma),
    };
  }

  const persistedMailbox = {
    id: "mailbox-1",
    userId: "user-1",
    email: "marketing@example.com",
    smtpHost: "smtp.example.com",
    smtpPort: 465,
    encryption: "SSL",
    smtpUsername: "marketing@example.com",
    smtpPasswordEncrypted: "encrypted-secret",
    senderName: null,
    replyTo: null,
    dailyLimit: 100,
    sendIntervalSeconds: 60,
    status: "verified",
    lastTestAt: new Date("2026-05-28T00:00:00.000Z"),
    lastTestSuccess: true,
    lastTestMessage: "SMTP test succeeded",
    createdAt: new Date("2026-05-28T00:00:00.000Z"),
    updatedAt: new Date("2026-05-28T00:00:00.000Z"),
  };

  it("creates sender mailboxes with normalized email and encrypted password", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.senderMailbox, "create").mockResolvedValue(persistedMailbox);

    await expect(
      repository.create({
        userId: "user-1",
        email: "Marketing@Example.com",
        smtpHost: "smtp.example.com",
        smtpPort: 465,
        encryption: "SSL",
        smtpUsername: "marketing@example.com",
        smtpPasswordEncrypted: "encrypted-secret",
        dailyLimit: 100,
        sendIntervalSeconds: 60,
        status: "verified",
        lastTestSuccess: true,
        lastTestMessage: "SMTP test succeeded",
      }),
    ).resolves.toMatchObject({
      id: "mailbox-1",
      userId: "user-1",
      email: "marketing@example.com",
      smtpPasswordEncrypted: "encrypted-secret",
    });

    expect(prisma.senderMailbox.create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        email: "marketing@example.com",
        smtpHost: "smtp.example.com",
        smtpPort: 465,
        encryption: "SSL",
        smtpUsername: "marketing@example.com",
        smtpPasswordEncrypted: "encrypted-secret",
        senderName: null,
        replyTo: null,
        dailyLimit: 100,
        sendIntervalSeconds: 60,
        status: "verified",
        lastTestAt: expect.any(Date),
        lastTestSuccess: true,
        lastTestMessage: "SMTP test succeeded",
      },
    });
  });

  it("lists only sender mailboxes owned by the current user", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.senderMailbox, "findMany").mockResolvedValue([persistedMailbox]);

    await expect(repository.findManyByUserId("user-1")).resolves.toHaveLength(1);

    expect(prisma.senderMailbox.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  });

  it("finds a sender mailbox by id only inside the current user's records", async () => {
    const { prisma, repository } = createRepository();
    jest.spyOn(prisma.senderMailbox, "findFirst").mockResolvedValue(null);

    await expect(repository.findById("user-1", "mailbox-2")).resolves.toBeNull();

    expect(prisma.senderMailbox.findFirst).toHaveBeenCalledWith({
      where: {
        id: "mailbox-2",
        userId: "user-1",
      },
    });
  });
});
