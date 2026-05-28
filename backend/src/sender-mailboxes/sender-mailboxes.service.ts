import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { SecretCryptoService } from "../crypto/secret-crypto.service";
import {
  SENDER_MAILBOX_REPOSITORY,
  SenderMailboxRepository,
} from "./sender-mailbox.repository";
import {
  PublicSenderMailbox,
  SenderMailbox,
  SenderMailboxInput,
} from "./sender-mailbox.types";
import { SmtpTesterService } from "./smtp-tester.service";

@Injectable()
export class SenderMailboxesService {
  constructor(
    @Inject(SENDER_MAILBOX_REPOSITORY) private readonly mailboxes: SenderMailboxRepository,
    private readonly crypto: SecretCryptoService,
    private readonly smtpTester: SmtpTesterService,
  ) {}

  async testConfig(input: SenderMailboxInput) {
    this.validateConfig(input);

    return this.smtpTester.test(input);
  }

  async create(userId: string, input: SenderMailboxInput): Promise<PublicSenderMailbox> {
    const testResult = await this.testConfig(input);
    const record = await this.mailboxes.create({
      userId,
      email: input.email.toLowerCase(),
      smtpHost: input.smtpHost,
      smtpPort: input.smtpPort,
      encryption: input.encryption,
      smtpUsername: input.smtpUsername,
      smtpPasswordEncrypted: this.crypto.encrypt(input.smtpPassword),
      senderName: input.senderName,
      replyTo: input.replyTo,
      dailyLimit: input.dailyLimit ?? 100,
      sendIntervalSeconds: input.sendIntervalSeconds ?? 60,
      status: testResult.verified ? "verified" : "failed",
      lastTestSuccess: testResult.verified,
      lastTestMessage: testResult.message,
    });

    return this.toPublic(record);
  }

  async list(userId: string): Promise<PublicSenderMailbox[]> {
    const records = await this.mailboxes.findManyByUserId(userId);
    return records.map((record) => this.toPublic(record));
  }

  private validateConfig(input: SenderMailboxInput) {
    if (!input.email || !input.smtpHost || !input.smtpUsername || !input.smtpPassword) {
      throw new BadRequestException("邮箱、SMTP 服务器、SMTP 账号和授权码不能为空");
    }

    if (!Number.isInteger(input.smtpPort) || input.smtpPort < 1 || input.smtpPort > 65535) {
      throw new BadRequestException("SMTP 端口不合法");
    }
  }

  private toPublic(record: SenderMailbox): PublicSenderMailbox {
    return {
      id: record.id,
      email: record.email,
      smtpHost: record.smtpHost,
      smtpPort: record.smtpPort,
      encryption: record.encryption,
      smtpUsername: record.smtpUsername,
      senderName: record.senderName,
      replyTo: record.replyTo,
      dailyLimit: record.dailyLimit,
      sendIntervalSeconds: record.sendIntervalSeconds,
      status: record.status,
      lastTestAt: record.lastTestAt,
      lastTestSuccess: record.lastTestSuccess,
      lastTestMessage: record.lastTestMessage,
    };
  }
}
