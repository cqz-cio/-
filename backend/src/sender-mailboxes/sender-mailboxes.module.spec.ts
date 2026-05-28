import { Test } from "@nestjs/testing";
import {
  InMemorySenderMailboxRepository,
  SENDER_MAILBOX_REPOSITORY,
} from "./sender-mailbox.repository";
import { SenderMailboxesModule } from "./sender-mailboxes.module";
import { PrismaSenderMailboxRepository } from "./prisma-sender-mailbox.repository";

describe("SenderMailboxesModule", () => {
  const originalRepository = process.env.SENDER_MAILBOX_REPOSITORY;
  const originalSecret = process.env.SMTP_SECRET_KEY;

  afterEach(() => {
    if (originalRepository === undefined) {
      delete process.env.SENDER_MAILBOX_REPOSITORY;
    } else {
      process.env.SENDER_MAILBOX_REPOSITORY = originalRepository;
    }

    if (originalSecret === undefined) {
      delete process.env.SMTP_SECRET_KEY;
    } else {
      process.env.SMTP_SECRET_KEY = originalSecret;
    }
  });

  it("uses Prisma sender mailbox repository by default", async () => {
    delete process.env.SENDER_MAILBOX_REPOSITORY;
    process.env.SMTP_SECRET_KEY = "12345678901234567890123456789012";

    const moduleRef = await Test.createTestingModule({
      imports: [SenderMailboxesModule],
    }).compile();

    expect(moduleRef.get(SENDER_MAILBOX_REPOSITORY)).toBeInstanceOf(PrismaSenderMailboxRepository);

    await moduleRef.close();
  });

  it("uses in-memory sender mailbox repository when explicitly configured", async () => {
    process.env.SENDER_MAILBOX_REPOSITORY = "memory";
    process.env.SMTP_SECRET_KEY = "12345678901234567890123456789012";

    const moduleRef = await Test.createTestingModule({
      imports: [SenderMailboxesModule],
    }).compile();

    expect(moduleRef.get(SENDER_MAILBOX_REPOSITORY)).toBeInstanceOf(InMemorySenderMailboxRepository);

    await moduleRef.close();
  });
});
