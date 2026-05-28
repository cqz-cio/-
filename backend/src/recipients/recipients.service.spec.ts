import { RecipientsService } from "./recipients.service";

describe("RecipientsService", () => {
  function createService() {
    const prisma = {
      recipientGroup: {
        findFirst: jest.fn(),
        upsert: jest.fn(),
        findMany: jest.fn(),
      },
      recipient: {
        findUnique: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
      },
    };

    return {
      prisma,
      service: new RecipientsService(prisma as any),
    };
  }

  it("imports valid recipients, deduplicates normalized emails, and reports invalid rows", async () => {
    const { prisma, service } = createService();
    prisma.recipientGroup.upsert.mockResolvedValue({ id: "group-1", name: "Leads" });
    prisma.recipient.findUnique.mockResolvedValue(null);
    prisma.recipient.create.mockResolvedValue({});

    const result = await service.importRecipients("user-1", {
      groupName: " Leads ",
      recipients: [
        { email: " Alice@Example.com ", name: "Alice" },
        { email: "bad-email", name: "Bad" },
        { email: "alice@example.com", name: "Duplicate" },
        { email: "bob@example.com", company: "Bob Co" },
      ],
    });

    expect(result).toEqual({
      importedCount: 2,
      duplicateCount: 1,
      invalidRows: [{ index: 1, email: "bad-email", reason: "Invalid email format" }],
    });
    expect(prisma.recipient.create).toHaveBeenCalledTimes(2);
    expect(prisma.recipient.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          groupId: "group-1",
          email: "alice@example.com",
        }),
      }),
    );
  });

  it("lists only recipients and groups owned by the current user", async () => {
    const { prisma, service } = createService();
    prisma.recipient.findMany.mockResolvedValue([]);
    prisma.recipientGroup.findMany.mockResolvedValue([]);

    await service.listRecipients("user-2");
    await service.listGroups("user-2");

    expect(prisma.recipient.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-2" } }),
    );
    expect(prisma.recipientGroup.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-2" } }),
    );
  });

  it("uses an existing group only when it belongs to the current user", async () => {
    const { prisma, service } = createService();
    prisma.recipientGroup.findFirst.mockResolvedValue({ id: "group-1", userId: "user-1" });
    prisma.recipient.findUnique.mockResolvedValue(null);
    prisma.recipient.create.mockResolvedValue({});

    await service.importRecipients("user-1", {
      groupId: "group-1",
      recipients: [{ email: "lead@example.com" }],
    });

    expect(prisma.recipientGroup.findFirst).toHaveBeenCalledWith({
      where: { id: "group-1", userId: "user-1" },
    });
    expect(prisma.recipient.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ groupId: "group-1" }),
      }),
    );
  });
});
