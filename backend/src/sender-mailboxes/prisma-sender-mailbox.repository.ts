import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateSenderMailboxRecord,
  SenderMailboxRepository,
} from "./sender-mailbox.repository";
import {
  MailboxEncryption,
  SenderMailbox,
  SenderMailboxStatus,
} from "./sender-mailbox.types";

type SenderMailboxRecord = {
  id: string;
  userId: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: string;
  smtpUsername: string;
  smtpPasswordEncrypted: string;
  senderName: string | null;
  replyTo: string | null;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: string;
  lastTestAt: Date | null;
  lastTestSuccess: boolean | null;
  lastTestMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class PrismaSenderMailboxRepository implements SenderMailboxRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSenderMailboxRecord): Promise<SenderMailbox> {
    const record = await this.prisma.senderMailbox.create({
      data: {
        userId: input.userId,
        email: input.email.toLowerCase(),
        smtpHost: input.smtpHost,
        smtpPort: input.smtpPort,
        encryption: input.encryption,
        smtpUsername: input.smtpUsername,
        smtpPasswordEncrypted: input.smtpPasswordEncrypted,
        senderName: input.senderName ?? null,
        replyTo: input.replyTo ?? null,
        dailyLimit: input.dailyLimit,
        sendIntervalSeconds: input.sendIntervalSeconds,
        status: input.status,
        lastTestAt: new Date(),
        lastTestSuccess: input.lastTestSuccess,
        lastTestMessage: input.lastTestMessage,
      },
    });

    return this.toSenderMailbox(record);
  }

  async findManyByUserId(userId: string): Promise<SenderMailbox[]> {
    const records = await this.prisma.senderMailbox.findMany({
      where: {
        userId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return records.map((record: SenderMailboxRecord) => this.toSenderMailbox(record));
  }

  async findById(userId: string, id: string): Promise<SenderMailbox | null> {
    const record = await this.prisma.senderMailbox.findFirst({
      where: {
        id,
        userId,
      },
    });

    return record ? this.toSenderMailbox(record) : null;
  }

  private toSenderMailbox(record: SenderMailboxRecord): SenderMailbox {
    return {
      ...record,
      encryption: this.toEncryption(record.encryption),
      status: this.toStatus(record.status),
    };
  }

  private toEncryption(encryption: string): MailboxEncryption {
    if (encryption === "SSL" || encryption === "STARTTLS" || encryption === "TLS") {
      return encryption;
    }

    return "NONE";
  }

  private toStatus(status: string): SenderMailboxStatus {
    if (status === "verified" || status === "failed" || status === "disabled") {
      return status;
    }

    return "unverified";
  }
}
