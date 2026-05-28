import { SecretCryptoService } from "../crypto/secret-crypto.service";
import { InMemorySenderMailboxRepository } from "./sender-mailbox.repository";
import { SenderMailboxesService } from "./sender-mailboxes.service";
import { SmtpTesterService } from "./smtp-tester.service";

describe("SenderMailboxesService", () => {
  function createService() {
    const repository = new InMemorySenderMailboxRepository();
    const crypto = new SecretCryptoService("12345678901234567890123456789012");
    const smtpTester = {
      test: jest.fn().mockResolvedValue({
        verified: true,
        message: "SMTP 测试成功，测试邮件已发送。",
      }),
    } as unknown as SmtpTesterService;
    const service = new SenderMailboxesService(repository, crypto, smtpTester);
    return { repository, service, smtpTester };
  }

  it("tests SMTP config without saving it", async () => {
    const { repository, service, smtpTester } = createService();
    const input = {
      email: "marketing@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 465,
      encryption: "SSL" as const,
      smtpUsername: "marketing@example.com",
      smtpPassword: "secret",
      senderName: "Marketing",
      testTo: "test@example.com",
    };

    await expect(service.testConfig(input)).resolves.toEqual({
      verified: true,
      message: "SMTP 测试成功，测试邮件已发送。",
    });
    expect(smtpTester.test).toHaveBeenCalledWith(input);
    await expect(repository.findManyByUserId("user-1")).resolves.toHaveLength(0);
  });

  it("creates verified mailbox records with encrypted password", async () => {
    const { repository, service } = createService();

    const mailbox = await service.create("user-1", {
      email: "marketing@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 465,
      encryption: "SSL",
      smtpUsername: "marketing@example.com",
      smtpPassword: "secret",
      senderName: "Marketing",
      replyTo: "sales@example.com",
      dailyLimit: 100,
      sendIntervalSeconds: 60,
      testTo: "test@example.com",
    });

    expect(mailbox).toMatchObject({
      email: "marketing@example.com",
      status: "verified",
      lastTestSuccess: true,
      lastTestMessage: "SMTP 测试成功，测试邮件已发送。",
    });
    expect(mailbox).not.toHaveProperty("smtpPasswordEncrypted");

    const stored = await repository.findById("user-1", mailbox.id);
    expect(stored?.smtpPasswordEncrypted).not.toContain("secret");
  });
});
