import { NotFoundException } from "@nestjs/common";
import { TemplatesService } from "./templates.service";

describe("TemplatesService", () => {
  function createService() {
    const prisma = {
      emailTemplate: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      recipient: {
        findFirst: jest.fn(),
      },
    };

    return {
      prisma,
      service: new TemplatesService(prisma as any),
    };
  }

  it("renders supported variables and replaces missing variables with empty strings", async () => {
    const { prisma, service } = createService();
    prisma.emailTemplate.findFirst.mockResolvedValue({
      id: "template-1",
      userId: "user-1",
      subject: "Hello {{name}} from {{company}}",
      body: "Email={{email}}, Country={{country}}, Missing={{missing}}",
    });

    const result = await service.preview("user-1", "template-1", {
      variables: {
        name: "Alice",
        email: "alice@example.com",
      },
    });

    expect(result).toEqual({
      renderedSubject: "Hello Alice from ",
      renderedBody: "Email=alice@example.com, Country=, Missing=",
    });
    expect(prisma.emailTemplate.findFirst).toHaveBeenCalledWith({
      where: { id: "template-1", userId: "user-1" },
    });
  });

  it("uses recipient variables only when the recipient belongs to the current user", async () => {
    const { prisma, service } = createService();
    prisma.emailTemplate.findFirst.mockResolvedValue({
      id: "template-1",
      userId: "user-1",
      subject: "{{name}}",
      body: "{{email}} {{company}} {{country}}",
    });
    prisma.recipient.findFirst.mockResolvedValue({
      id: "recipient-1",
      userId: "user-1",
      email: "buyer@example.com",
      name: "Buyer",
      company: "Buyer Co",
      country: "US",
    });

    const result = await service.preview("user-1", "template-1", {
      recipientId: "recipient-1",
    });

    expect(result.renderedSubject).toBe("Buyer");
    expect(result.renderedBody).toBe("buyer@example.com Buyer Co US");
    expect(prisma.recipient.findFirst).toHaveBeenCalledWith({
      where: { id: "recipient-1", userId: "user-1" },
    });
  });

  it("throws not found for templates outside the current user", async () => {
    const { prisma, service } = createService();
    prisma.emailTemplate.findFirst.mockResolvedValue(null);

    await expect(service.getTemplate("user-1", "template-2")).rejects.toBeInstanceOf(NotFoundException);
  });
});
