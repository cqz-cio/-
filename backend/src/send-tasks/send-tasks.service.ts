import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  SEND_TASKS_REPOSITORY,
  SendTasksRepository,
} from "./send-tasks.repository";
import {
  EmailTemplateRecord,
  RecipientRecord,
  SendTaskCreateInput,
  SendTaskItemRecord,
} from "./send-tasks.types";

@Injectable()
export class SendTasksService {
  constructor(@Inject(SEND_TASKS_REPOSITORY) private readonly repository: SendTasksRepository) {}

  async create(userId: string, input: SendTaskCreateInput) {
    const mailbox = await this.repository.findVerifiedMailbox(userId, input.senderMailboxId);
    if (!mailbox) {
      throw new BadRequestException("发信邮箱不存在或未验证");
    }

    const template = await this.repository.findTemplate(userId, input.templateId);
    if (!template) {
      throw new BadRequestException("邮件模板不存在");
    }

    const recipients = await this.repository.findRecipients(userId, {
      recipientIds: input.recipientIds,
      recipientGroupId: input.recipientGroupId,
    });
    if (recipients.length === 0) {
      throw new BadRequestException("没有可发送的收件人");
    }

    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : new Date();
    const dailyLimit = Math.min(input.dailyLimit ?? mailbox.dailyLimit, mailbox.dailyLimit);
    const sendIntervalSeconds = input.sendIntervalSeconds ?? mailbox.sendIntervalSeconds;
    const items: Array<Omit<SendTaskItemRecord, "id" | "createdAt" | "updatedAt" | "retryCount">> = [];
    let skippedCount = 0;

    for (const recipient of recipients) {
      const suppressionReason = await this.suppressionReason(userId, recipient.email);
      const status = suppressionReason ? "skipped" : "pending";
      if (suppressionReason) skippedCount += 1;
      items.push({
        taskId: "",
        userId,
        recipientId: recipient.id,
        recipientEmail: recipient.email,
        recipientName: recipient.name ?? null,
        recipientCompany: recipient.company ?? null,
        recipientCountry: recipient.country ?? null,
        renderedSubject: this.render(template.subject, recipient),
        renderedBody: this.render(template.body, recipient),
        status,
        scheduledAt,
        sendingStartedAt: null,
        sentAt: null,
        failedAt: null,
        skippedAt: suppressionReason ? new Date() : null,
        canceledAt: null,
        failureReason: suppressionReason,
        failureCode: null,
        smtpResponse: null,
        lockedAt: null,
        lockedBy: null,
      });
    }

    return this.repository.createTask({
      task: {
        userId,
        senderMailboxId: mailbox.id,
        templateId: template.id,
        recipientGroupId: input.recipientGroupId ?? null,
        name: input.name.trim(),
        scheduledAt,
        dailyLimit,
        sendIntervalSeconds,
        status: skippedCount === recipients.length ? "completed" : "pending",
        totalCount: recipients.length,
        successCount: 0,
        failedCount: 0,
        skippedCount,
        canceledCount: 0,
        lastSentAt: null,
        startedAt: null,
        pausedAt: null,
        stoppedAt: null,
        completedAt: skippedCount === recipients.length ? new Date() : null,
        failureReason: null,
      },
      items,
    });
  }

  list(userId: string) {
    return this.repository.listTasks(userId);
  }

  async get(userId: string, id: string) {
    const task = await this.repository.getTask(userId, id);
    if (!task) throw new NotFoundException("发送任务不存在");
    return task;
  }

  async listItems(userId: string, taskId: string) {
    await this.get(userId, taskId);
    return this.repository.listItems(userId, taskId);
  }

  async pause(userId: string, id: string) {
    const task = await this.get(userId, id);
    if (task.status !== "pending" && task.status !== "running") {
      throw new BadRequestException("Task cannot be paused from its current state");
    }
    return this.repository.updateTask(userId, id, { status: "paused", pausedAt: new Date() });
  }

  async resume(userId: string, id: string) {
    const task = await this.get(userId, id);
    if (task.status !== "paused") {
      throw new BadRequestException("Task cannot be resumed from its current state");
    }
    return this.repository.updateTask(userId, id, { status: "running", pausedAt: null });
  }

  async stop(userId: string, id: string) {
    const task = await this.get(userId, id);
    if (task.status !== "pending" && task.status !== "running" && task.status !== "paused") {
      throw new BadRequestException("Task cannot be stopped from its current state");
    }
    const now = new Date();
    const canceledCount = await this.repository.cancelPendingItems(userId, id, now);
    return this.repository.updateTask(userId, id, {
      status: "stopped",
      stoppedAt: now,
      canceledCount: task.canceledCount + canceledCount,
    });
  }

  async failedExport(userId: string, id: string) {
    await this.get(userId, id);
    return this.repository.failedExport(userId, id);
  }

  private async suppressionReason(userId: string, email: string) {
    if (await this.repository.isUnsubscribed(userId, email)) {
      return "recipient unsubscribed";
    }
    if (await this.repository.isBlacklisted(userId, email)) {
      return "recipient blacklisted";
    }
    return null;
  }

  private render(template: string, recipient: RecipientRecord | EmailTemplateRecord) {
    const values: Record<string, string | null | undefined> = {
      email: "email" in recipient ? recipient.email : "",
      name: "name" in recipient ? recipient.name : "",
      company: "company" in recipient ? recipient.company : "",
      country: "country" in recipient ? recipient.country : "",
    };
    return template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, key: string) => values[key] ?? "");
  }
}
