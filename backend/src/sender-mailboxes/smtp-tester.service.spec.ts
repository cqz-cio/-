import { SmtpTesterService } from "./smtp-tester.service";

describe("SmtpTesterService", () => {
  function createTransporter() {
    return {
      verify: jest.fn().mockResolvedValue(true),
      sendMail: jest.fn().mockResolvedValue({ messageId: "test-message" }),
    };
  }

  it("verifies SMTP and sends a test email with SSL transport settings", async () => {
    const transporter = createTransporter();
    const createTransport = jest.fn().mockReturnValue(transporter);
    const service = new SmtpTesterService(createTransport);

    const result = await service.test({
      email: "marketing@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 465,
      encryption: "SSL",
      smtpUsername: "marketing@example.com",
      smtpPassword: "secret",
      senderName: "Marketing",
      replyTo: "sales@example.com",
      testTo: "test@example.com",
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.example.com",
      port: 465,
      secure: true,
      requireTLS: false,
      auth: {
        user: "marketing@example.com",
        pass: "secret",
      },
    });
    expect(transporter.verify).toHaveBeenCalledTimes(1);
    expect(transporter.sendMail).toHaveBeenCalledWith({
      from: "\"Marketing\" <marketing@example.com>",
      to: "test@example.com",
      replyTo: "sales@example.com",
      subject: "SMTP 测试邮件",
      text: "这是一封 SMTP 测试邮件。如果你收到，说明发信邮箱配置可用。",
    });
    expect(result).toEqual({
      verified: true,
      message: "SMTP 测试成功，测试邮件已发送。",
    });
  });

  it("uses STARTTLS transport settings without SSL secure mode", async () => {
    const transporter = createTransporter();
    const createTransport = jest.fn().mockReturnValue(transporter);
    const service = new SmtpTesterService(createTransport);

    await service.test({
      email: "marketing@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 587,
      encryption: "STARTTLS",
      smtpUsername: "marketing@example.com",
      smtpPassword: "secret",
      testTo: "test@example.com",
    });

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        secure: false,
        requireTLS: true,
      }),
    );
  });

  it("maps auth failures to a friendly message", async () => {
    const transporter = {
      verify: jest.fn().mockRejectedValue(new Error("535 Authentication failed")),
      sendMail: jest.fn(),
    };
    const service = new SmtpTesterService(jest.fn().mockReturnValue(transporter));

    await expect(
      service.test({
        email: "marketing@example.com",
        smtpHost: "smtp.example.com",
        smtpPort: 465,
        encryption: "SSL",
        smtpUsername: "marketing@example.com",
        smtpPassword: "wrong",
        testTo: "test@example.com",
      }),
    ).rejects.toThrow("邮箱账号或授权码错误，请确认已开启 SMTP 服务并使用授权码");
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });

  it("maps local certificate chain failures to a system CA hint", async () => {
    const transporter = {
      verify: jest.fn().mockRejectedValue(new Error("UNABLE_TO_VERIFY_LEAF_SIGNATURE unable to verify the first certificate")),
      sendMail: jest.fn(),
    };
    const service = new SmtpTesterService(jest.fn().mockReturnValue(transporter));

    await expect(
      service.test({
        email: "marketing@example.com",
        smtpHost: "smtp.qq.com",
        smtpPort: 465,
        encryption: "SSL",
        smtpUsername: "marketing@example.com",
        smtpPassword: "secret",
        testTo: "test@example.com",
      }),
    ).rejects.toThrow("本机 Node 证书库无法验证 SMTP 证书链，请用 NODE_OPTIONS=--use-system-ca 启动后端后重试");
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });
});
