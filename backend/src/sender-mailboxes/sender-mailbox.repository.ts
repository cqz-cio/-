import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { SenderMailbox } from "./sender-mailbox.types";

export const SENDER_MAILBOX_REPOSITORY = "SENDER_MAILBOX_REPOSITORY";

export interface CreateSenderMailboxRecord {
  userId: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: SenderMailbox["encryption"];
  smtpUsername: string;
  smtpPasswordEncrypted: string;
  senderName?: string;
  replyTo?: string;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: SenderMailbox["status"];
  lastTestSuccess: boolean;
  lastTestMessage: string;
}

export interface SenderMailboxRepository {
  create(input: CreateSenderMailboxRecord): Promise<SenderMailbox>;
  findManyByUserId(userId: string): Promise<SenderMailbox[]>;
  findById(userId: string, id: string): Promise<SenderMailbox | null>;
}

@Injectable()
export class InMemorySenderMailboxRepository implements SenderMailboxRepository {
  private readonly records = new Map<string, SenderMailbox>();

  async create(input: CreateSenderMailboxRecord): Promise<SenderMailbox> {
    const now = new Date();
    const record: SenderMailbox = {
      id: randomUUID(),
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
      lastTestAt: now,
      lastTestSuccess: input.lastTestSuccess,
      lastTestMessage: input.lastTestMessage,
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(record.id, record);
    return record;
  }

  async findManyByUserId(userId: string): Promise<SenderMailbox[]> {
    return [...this.records.values()].filter((record) => record.userId === userId);
  }

  async findById(userId: string, id: string): Promise<SenderMailbox | null> {
    const record = this.records.get(id);
    return record?.userId === userId ? record : null;
  }
}
