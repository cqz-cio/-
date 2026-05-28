import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateTaskRepositoryInput,
  EmailTemplateRecord,
  FailedExportRow,
  RecipientRecord,
  SenderMailboxRecord,
  SendTaskItemRecord,
  SendTaskItemStatus,
  SendTaskRecord,
  SendTaskStatus,
  TaskWithSendContext,
} from "./send-tasks.types";

export const SEND_TASKS_REPOSITORY = "SEND_TASKS_REPOSITORY";

export interface SendTasksRepository {
  findVerifiedMailbox(userId: string, id: string): Promise<SenderMailboxRecord | null>;
  findTemplate(userId: string, id: string): Promise<EmailTemplateRecord | null>;
  findRecipients(userId: string, input: { recipientIds?: string[]; recipientGroupId?: string }): Promise<RecipientRecord[]>;
  isUnsubscribed(userId: string, email: string): Promise<boolean>;
  isBlacklisted(userId: string, email: string): Promise<boolean>;
  createTask(input: CreateTaskRepositoryInput): Promise<SendTaskRecord>;
  listTasks(userId: string): Promise<SendTaskRecord[]>;
  getTask(userId: string, id: string): Promise<SendTaskRecord | null>;
  listItems(userId: string, taskId: string): Promise<SendTaskItemRecord[]>;
  updateTask(userId: string, id: string, data: Partial<SendTaskRecord>): Promise<SendTaskRecord>;
  cancelPendingItems(userId: string, taskId: string, now: Date): Promise<number>;
  findDueSendContext(now: Date): Promise<TaskWithSendContext | null>;
  claimItemForSending(itemId: string, now: Date): Promise<boolean>;
  markItemSuccess(taskId: string, itemId: string, now: Date, smtpResponse?: string | null): Promise<void>;
  markItemFailed(taskId: string, itemId: string, now: Date, reason: string, code?: string | null): Promise<void>;
  markItemSkipped(taskId: string, itemId: string, now: Date, reason: string): Promise<void>;
  scheduleNextPendingItem(taskId: string, scheduledAt: Date): Promise<void>;
  countSentToday(taskId: string, now: Date): Promise<number>;
  countSenderMailboxAttemptsToday(senderMailboxId: string, now: Date): Promise<number>;
  failedExport(userId: string, taskId: string): Promise<FailedExportRow[]>;
}

const TERMINAL_ITEM_STATUSES: SendTaskItemStatus[] = ["success", "failed", "skipped", "canceled"];

function nowRecord<T extends object>(value: T): T & { createdAt: Date; updatedAt: Date } {
  const now = new Date();
  return { ...value, createdAt: now, updatedAt: now };
}

@Injectable()
export class InMemorySendTasksRepository implements SendTasksRepository {
  private readonly mailboxes = new Map<string, SenderMailboxRecord>();
  private readonly templates = new Map<string, EmailTemplateRecord>();
  private readonly recipients = new Map<string, RecipientRecord>();
  private readonly unsubscribe = new Set<string>();
  private readonly blacklist = new Set<string>();
  private readonly tasks = new Map<string, SendTaskRecord>();
  private readonly items = new Map<string, SendTaskItemRecord>();

  seedMailbox(input: Partial<SenderMailboxRecord> & Pick<SenderMailboxRecord, "id" | "userId" | "email">) {
    this.mailboxes.set(input.id, {
      smtpHost: "smtp.example.com",
      smtpPort: 465,
      encryption: "SSL",
      smtpUsername: input.email,
      smtpPasswordEncrypted: "encrypted",
      dailyLimit: 100,
      sendIntervalSeconds: 60,
      status: "verified",
      ...input,
    });
  }

  seedTemplate(input: Partial<EmailTemplateRecord> & Pick<EmailTemplateRecord, "id" | "userId" | "subject" | "body">) {
    this.templates.set(input.id, {
      name: "Template",
      bodyType: "html",
      ...input,
    });
  }

  seedRecipient(input: Partial<RecipientRecord> & Pick<RecipientRecord, "id" | "userId" | "email">) {
    this.recipients.set(input.id, {
      status: "active",
      ...input,
    });
  }

  seedUnsubscribe(userId: string, email: string) {
    this.unsubscribe.add(this.suppressionKey(userId, email));
  }

  seedBlacklist(userId: string, email: string) {
    this.blacklist.add(this.suppressionKey(userId, email));
  }

  seedTaskWithItems(input: {
    userId: string;
    status?: SendTaskStatus;
    dailyLimit?: number;
    successCount?: number;
    sendIntervalSeconds?: number;
    scheduledAt?: Date;
    senderMailbox?: Partial<SenderMailboxRecord>;
    template?: Partial<EmailTemplateRecord>;
    items: Array<Partial<SendTaskItemRecord> & { email: string; name?: string; company?: string; country?: string }>;
  }) {
    const mailboxId = randomUUID();
    const templateId = randomUUID();
    this.seedMailbox({
      id: mailboxId,
      userId: input.userId,
      email: input.senderMailbox?.email ?? "sender@example.com",
      ...input.senderMailbox,
    });
    this.seedTemplate({
      id: templateId,
      userId: input.userId,
      subject: input.template?.subject ?? "Subject",
      body: input.template?.body ?? "Body",
      ...input.template,
    });
    const task = nowRecord({
      id: randomUUID(),
      userId: input.userId,
      senderMailboxId: mailboxId,
      templateId,
      recipientGroupId: null,
      name: "Task",
      scheduledAt: input.scheduledAt ?? new Date(),
      dailyLimit: input.dailyLimit ?? 100,
      sendIntervalSeconds: input.sendIntervalSeconds ?? 60,
      status: input.status ?? "running",
      totalCount: input.items.length,
      successCount: input.successCount ?? 0,
      failedCount: 0,
      skippedCount: 0,
      canceledCount: 0,
      lastSentAt: null,
      startedAt: null,
      pausedAt: null,
      stoppedAt: null,
      completedAt: null,
      failureReason: null,
    });
    this.tasks.set(task.id, task);
    for (const inputItem of input.items) {
      const item = nowRecord({
        id: randomUUID(),
        taskId: task.id,
        userId: input.userId,
        recipientId: null,
        recipientEmail: inputItem.email,
        recipientName: inputItem.name ?? null,
        recipientCompany: inputItem.company ?? null,
        recipientCountry: inputItem.country ?? null,
        renderedSubject: null,
        renderedBody: null,
        status: inputItem.status ?? "pending",
        scheduledAt: inputItem.scheduledAt ?? task.scheduledAt,
        sendingStartedAt: inputItem.sendingStartedAt ?? null,
        sentAt: inputItem.sentAt ?? null,
        failedAt: inputItem.failedAt ?? null,
        skippedAt: inputItem.skippedAt ?? null,
        canceledAt: inputItem.canceledAt ?? null,
        failureReason: null,
        failureCode: null,
        smtpResponse: null,
        retryCount: 0,
        lockedAt: inputItem.lockedAt ?? null,
        lockedBy: null,
      });
      this.items.set(item.id, item);
    }
    return task;
  }

  async findVerifiedMailbox(userId: string, id: string) {
    const mailbox = this.mailboxes.get(id);
    return mailbox?.userId === userId && mailbox.status === "verified" ? mailbox : null;
  }

  async findTemplate(userId: string, id: string) {
    const template = this.templates.get(id);
    return template?.userId === userId ? template : null;
  }

  async findRecipients(userId: string, input: { recipientIds?: string[]; recipientGroupId?: string }) {
    const ids = input.recipientIds ? new Set(input.recipientIds) : null;
    return [...this.recipients.values()].filter((recipient) => {
      if (recipient.userId !== userId || recipient.status !== "active") return false;
      if (ids) return ids.has(recipient.id);
      if (input.recipientGroupId) return recipient.groupId === input.recipientGroupId;
      return true;
    });
  }

  async isUnsubscribed(userId: string, email: string) {
    return this.unsubscribe.has(this.suppressionKey(userId, email));
  }

  async isBlacklisted(userId: string, email: string) {
    return this.blacklist.has(this.suppressionKey(userId, email));
  }

  async createTask(input: CreateTaskRepositoryInput) {
    const task = nowRecord({ ...input.task, id: randomUUID() });
    this.tasks.set(task.id, task);
    for (const itemInput of input.items) {
      const item = nowRecord({ ...itemInput, id: randomUUID(), taskId: task.id, retryCount: 0 });
      this.items.set(item.id, item);
    }
    return task;
  }

  async listTasks(userId: string) {
    return [...this.tasks.values()].filter((task) => task.userId === userId);
  }

  async getTask(userId: string, id: string) {
    const task = this.tasks.get(id);
    return task?.userId === userId ? task : null;
  }

  async listItems(userId: string, taskId: string) {
    return [...this.items.values()].filter((item) => item.userId === userId && item.taskId === taskId);
  }

  async updateTask(userId: string, id: string, data: Partial<SendTaskRecord>) {
    const task = await this.getTask(userId, id);
    if (!task) throw new Error("Task not found");
    const updated = { ...task, ...data, updatedAt: new Date() };
    this.tasks.set(id, updated);
    return updated;
  }

  private async updateTaskAfterItemAttempt(taskId: string, data: Partial<SendTaskRecord>) {
    const task = this.tasks.get(taskId);
    if (!task) return;
    const updated = {
      ...task,
      ...data,
      status: task.status === "pending" ? "running" : task.status,
      updatedAt: new Date(),
    };
    this.tasks.set(taskId, updated);
  }

  async cancelPendingItems(userId: string, taskId: string, now: Date) {
    let count = 0;
    for (const item of await this.listItems(userId, taskId)) {
      if (item.status === "pending" || item.status === "sending") {
        this.items.set(item.id, { ...item, status: "canceled", canceledAt: now, updatedAt: now });
        count += 1;
      }
    }
    return count;
  }

  async findDueSendContext(now: Date) {
    const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
    const item = [...this.items.values()]
      .filter((candidate) => {
        const due = !candidate.scheduledAt || candidate.scheduledAt <= now;
        const pending = candidate.status === "pending";
        const stale = candidate.status === "sending" && (!candidate.lockedAt || candidate.lockedAt <= staleBefore);
        return due && (pending || stale);
      })
      .sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0))[0];
    if (!item) return null;
    const task = this.tasks.get(item.taskId);
    if (!task || (task.status !== "pending" && task.status !== "running")) return null;
    const senderMailbox = this.mailboxes.get(task.senderMailboxId);
    const template = this.templates.get(task.templateId);
    if (!senderMailbox || !template) return null;
    return { task, item, senderMailbox, template };
  }

  async claimItemForSending(itemId: string, now: Date) {
    const item = this.items.get(itemId);
    const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
    const staleSending = item?.status === "sending" && (!item.lockedAt || item.lockedAt <= staleBefore);
    if (!item || (item.status !== "pending" && !staleSending)) {
      return false;
    }
    this.items.set(itemId, { ...item, status: "sending", sendingStartedAt: now, lockedAt: now, updatedAt: now });
    return true;
  }

  async markItemSuccess(taskId: string, itemId: string, now: Date, smtpResponse?: string | null) {
    const item = this.items.get(itemId);
    const task = this.tasks.get(taskId);
    if (!item || TERMINAL_ITEM_STATUSES.includes(item.status)) return;
    this.items.set(itemId, { ...item, status: "success", sentAt: now, smtpResponse, updatedAt: now });
    if (task) await this.updateTaskAfterItemAttempt(taskId, { successCount: task.successCount + 1, lastSentAt: now });
    await this.completeTaskIfDone(taskId, now);
  }

  async markItemFailed(taskId: string, itemId: string, now: Date, reason: string, code?: string | null) {
    const item = this.items.get(itemId);
    const task = this.tasks.get(taskId);
    if (!item || TERMINAL_ITEM_STATUSES.includes(item.status)) return;
    this.items.set(itemId, { ...item, status: "failed", failedAt: now, failureReason: reason, failureCode: code ?? null, updatedAt: now });
    if (task) await this.updateTaskAfterItemAttempt(taskId, { failedCount: task.failedCount + 1, lastSentAt: now });
    await this.completeTaskIfDone(taskId, now);
  }

  async markItemSkipped(taskId: string, itemId: string, now: Date, reason: string) {
    const item = this.items.get(itemId);
    const task = this.tasks.get(taskId);
    if (!item || TERMINAL_ITEM_STATUSES.includes(item.status)) return;
    this.items.set(itemId, { ...item, status: "skipped", skippedAt: now, failureReason: reason, updatedAt: now });
    if (task) await this.updateTaskAfterItemAttempt(taskId, { skippedCount: task.skippedCount + 1 });
    await this.completeTaskIfDone(taskId, now);
  }

  async scheduleNextPendingItem(taskId: string, scheduledAt: Date) {
    const next = [...this.items.values()]
      .filter((item) => item.taskId === taskId && item.status === "pending")
      .sort((a, b) => (a.createdAt.getTime() - b.createdAt.getTime()))[0];
    if (next) this.items.set(next.id, { ...next, scheduledAt, updatedAt: new Date() });
  }

  async failedExport(userId: string, taskId: string) {
    return (await this.listItems(userId, taskId))
      .filter((item) => item.status === "failed")
      .map((item) => ({ email: item.recipientEmail, reason: item.failureReason ?? null }));
  }

  async countSentToday(taskId: string, now: Date) {
    const task = this.tasks.get(taskId);
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const count = [...this.items.values()].filter((item) => {
      return item.taskId === taskId && item.status === "success" && item.sentAt && item.sentAt >= start && item.sentAt <= now;
    }).length;
    return Math.max(count, task?.successCount ?? 0);
  }

  async countSenderMailboxAttemptsToday(senderMailboxId: string, now: Date) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return [...this.items.values()].filter((item) => {
      const task = this.tasks.get(item.taskId);
      if (task?.senderMailboxId !== senderMailboxId) return false;
      if (item.status === "success") return Boolean(item.sentAt && item.sentAt >= start && item.sentAt <= now);
      if (item.status === "failed") return Boolean(item.failedAt && item.failedAt >= start && item.failedAt <= now);
      if (item.status === "sending") return Boolean(item.sendingStartedAt && item.sendingStartedAt >= start && item.sendingStartedAt <= now);
      return false;
    }).length;
  }

  private suppressionKey(userId: string, email: string) {
    return `${userId}:${email.trim().toLowerCase()}`;
  }

  private async completeTaskIfDone(taskId: string, now: Date) {
    const task = this.tasks.get(taskId);
    if (!task || task.status === "completed" || task.status === "stopped") return;
    const items = [...this.items.values()].filter((item) => item.taskId === taskId);
    if (items.length > 0 && items.every((item) => TERMINAL_ITEM_STATUSES.includes(item.status))) {
      this.tasks.set(taskId, { ...task, status: "completed", completedAt: now, updatedAt: now });
    }
  }
}

@Injectable()
export class PrismaSendTasksRepository implements SendTasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findVerifiedMailbox(userId: string, id: string) {
    return this.prisma.senderMailbox.findFirst({ where: { id, userId, status: "verified" } });
  }

  async findTemplate(userId: string, id: string) {
    return this.prisma.emailTemplate.findFirst({ where: { id, userId } });
  }

  async findRecipients(userId: string, input: { recipientIds?: string[]; recipientGroupId?: string }) {
    return this.prisma.recipient.findMany({
      where: {
        userId,
        status: "active",
        ...(input.recipientIds ? { id: { in: input.recipientIds } } : {}),
        ...(input.recipientGroupId ? { groupId: input.recipientGroupId } : {}),
      },
    });
  }

  async isUnsubscribed(userId: string, email: string) {
    const count = await this.prisma.unsubscribeEntry.count({ where: { userId, email: email.toLowerCase() } });
    return count > 0;
  }

  async isBlacklisted(userId: string, email: string) {
    const count = await this.prisma.blacklistEntry.count({ where: { userId, email: email.toLowerCase() } });
    return count > 0;
  }

  async createTask(input: CreateTaskRepositoryInput) {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const task = await tx.sendTask.create({ data: input.task });
      if (input.items.length > 0) {
        await tx.sendTaskItem.createMany({
          data: input.items.map((item) => ({ ...item, taskId: task.id })),
        });
      }
      return task as SendTaskRecord;
    });
  }

  async listTasks(userId: string) {
    return this.prisma.sendTask.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }) as Promise<SendTaskRecord[]>;
  }

  async getTask(userId: string, id: string) {
    return this.prisma.sendTask.findFirst({ where: { id, userId } }) as Promise<SendTaskRecord | null>;
  }

  async listItems(userId: string, taskId: string) {
    return this.prisma.sendTaskItem.findMany({ where: { userId, taskId }, orderBy: { createdAt: "asc" } }) as Promise<SendTaskItemRecord[]>;
  }

  async updateTask(userId: string, id: string, data: Partial<SendTaskRecord>) {
    await this.prisma.sendTask.updateMany({ where: { id, userId }, data });
    const task = await this.getTask(userId, id);
    if (!task) throw new Error("Task not found");
    return task;
  }

  private async updateTaskAfterItemAttempt(taskId: string, data: Prisma.SendTaskUpdateManyMutationInput) {
    await this.prisma.sendTask.updateMany({
      where: { id: taskId },
      data,
    });
    await this.prisma.sendTask.updateMany({
      where: { id: taskId, status: "pending" },
      data: { status: "running" },
    });
  }

  async cancelPendingItems(userId: string, taskId: string, now: Date) {
    const result = await this.prisma.sendTaskItem.updateMany({
      where: { userId, taskId, status: { in: ["pending", "sending"] } },
      data: { status: "canceled", canceledAt: now },
    });
    return result.count;
  }

  async findDueSendContext(now: Date) {
    const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
    const item = await this.prisma.sendTaskItem.findFirst({
      where: {
        OR: [
          { status: "pending", OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }] },
          { status: "sending", OR: [{ lockedAt: null }, { lockedAt: { lte: staleBefore } }] },
        ],
      },
      orderBy: { scheduledAt: "asc" },
    });
    if (!item) return null;
    const task = await this.prisma.sendTask.findFirst({
      where: { id: item.taskId, status: { in: ["pending", "running"] } },
    });
    if (!task) return null;
    const [senderMailbox, template] = await Promise.all([
      this.prisma.senderMailbox.findUnique({ where: { id: task.senderMailboxId } }),
      this.prisma.emailTemplate.findUnique({ where: { id: task.templateId } }),
    ]);
    if (!senderMailbox || !template) return null;
    return { task, item, senderMailbox, template } as TaskWithSendContext;
  }

  async claimItemForSending(itemId: string, now: Date) {
    const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
    const result = await this.prisma.sendTaskItem.updateMany({
      where: {
        id: itemId,
        OR: [
          { status: "pending" },
          { status: "sending", OR: [{ lockedAt: null }, { lockedAt: { lte: staleBefore } }] },
        ],
      },
      data: { status: "sending", sendingStartedAt: now, lockedAt: now },
    });
    return result.count === 1;
  }

  async markItemSuccess(taskId: string, itemId: string, now: Date, smtpResponse?: string | null) {
    const updated = await this.prisma.sendTaskItem.updateMany({
      where: { id: itemId, status: { notIn: TERMINAL_ITEM_STATUSES } },
      data: { status: "success", sentAt: now, smtpResponse },
    });
    if (updated.count === 0) return;
    await this.updateTaskAfterItemAttempt(taskId, { successCount: { increment: 1 }, lastSentAt: now });
    await this.completeTaskIfDone(taskId, now);
  }

  async markItemFailed(taskId: string, itemId: string, now: Date, reason: string, code?: string | null) {
    const updated = await this.prisma.sendTaskItem.updateMany({
      where: { id: itemId, status: { notIn: TERMINAL_ITEM_STATUSES } },
      data: { status: "failed", failedAt: now, failureReason: reason, failureCode: code ?? null },
    });
    if (updated.count === 0) return;
    await this.updateTaskAfterItemAttempt(taskId, { failedCount: { increment: 1 }, lastSentAt: now });
    await this.completeTaskIfDone(taskId, now);
  }

  async markItemSkipped(taskId: string, itemId: string, now: Date, reason: string) {
    const updated = await this.prisma.sendTaskItem.updateMany({
      where: { id: itemId, status: { notIn: TERMINAL_ITEM_STATUSES } },
      data: { status: "skipped", skippedAt: now, failureReason: reason },
    });
    if (updated.count === 0) return;
    await this.updateTaskAfterItemAttempt(taskId, { skippedCount: { increment: 1 } });
    await this.completeTaskIfDone(taskId, now);
  }

  async scheduleNextPendingItem(taskId: string, scheduledAt: Date) {
    const next = await this.prisma.sendTaskItem.findFirst({
      where: { taskId, status: "pending" },
      orderBy: { createdAt: "asc" },
    });
    if (next) {
      await this.prisma.sendTaskItem.update({ where: { id: next.id }, data: { scheduledAt } });
    }
  }

  async failedExport(userId: string, taskId: string) {
    const rows = await this.prisma.sendTaskItem.findMany({
      where: { userId, taskId, status: "failed" },
      select: { recipientEmail: true, failureReason: true },
    });
    return rows.map((row: { recipientEmail: string; failureReason: string | null }) => ({ email: row.recipientEmail, reason: row.failureReason }));
  }

  async countSentToday(taskId: string, now: Date) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return this.prisma.sendTaskItem.count({
      where: {
        taskId,
        status: "success",
        sentAt: {
          gte: start,
          lte: now,
        },
      },
    });
  }

  async countSenderMailboxAttemptsToday(senderMailboxId: string, now: Date) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return this.prisma.sendTaskItem.count({
      where: {
        task: { senderMailboxId },
        OR: [
          { status: "success", sentAt: { gte: start, lte: now } },
          { status: "failed", failedAt: { gte: start, lte: now } },
          { status: "sending", sendingStartedAt: { gte: start, lte: now } },
        ],
      },
    });
  }

  private async completeTaskIfDone(taskId: string, now: Date) {
    const remaining = await this.prisma.sendTaskItem.count({
      where: {
        taskId,
        status: { notIn: ["success", "failed", "skipped", "canceled"] },
      },
    });
    if (remaining > 0) return;

    await this.prisma.sendTask.updateMany({
      where: { id: taskId, status: { notIn: ["completed", "stopped"] } },
      data: { status: "completed", completedAt: now },
    });
  }
}
