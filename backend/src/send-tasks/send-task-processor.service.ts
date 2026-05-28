import { Inject, Injectable } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import {
  SEND_TASKS_REPOSITORY,
  SendTasksRepository,
} from "./send-tasks.repository";
import { SenderMailboxRecord, TaskWithSendContext } from "./send-tasks.types";

export const SEND_TASK_TRANSPORT_FACTORY = "SEND_TASK_TRANSPORT_FACTORY";

interface TransporterLike {
  sendMail(options: {
    from: string;
    to: string;
    replyTo?: string | null;
    subject: string;
    html?: string;
    text?: string;
  }): Promise<{ response?: string } | unknown>;
}

export type SendTaskTransportFactory = (mailbox: SenderMailboxRecord) => TransporterLike;

@Injectable()
export class SendTaskProcessorService {
  constructor(
    @Inject(SEND_TASKS_REPOSITORY) private readonly repository: SendTasksRepository,
    @Inject(SEND_TASK_TRANSPORT_FACTORY)
    private readonly transportFactory: SendTaskTransportFactory = (mailbox) =>
      nodemailer.createTransport({
        host: mailbox.smtpHost,
        port: mailbox.smtpPort,
        secure: mailbox.encryption === "SSL",
        requireTLS: mailbox.encryption === "STARTTLS" || mailbox.encryption === "TLS",
        auth: {
          user: mailbox.smtpUsername,
          pass: mailbox.smtpPasswordEncrypted,
        },
      }) as TransporterLike,
  ) {}

  async processDueItems(now = new Date()) {
    const context = await this.repository.findDueSendContext(now);
    if (!context || !(await this.canSend(context, now))) {
      return { processed: 0 };
    }

    if (!(await this.repository.claimItemForSending(context.item.id, now))) {
      return { processed: 0 };
    }

    if (await this.repository.isUnsubscribed(context.item.userId, context.item.recipientEmail)) {
      await this.repository.markItemSkipped(context.task.id, context.item.id, now, "recipient unsubscribed");
      return { processed: 1 };
    }

    if (await this.repository.isBlacklisted(context.item.userId, context.item.recipientEmail)) {
      await this.repository.markItemSkipped(context.task.id, context.item.id, now, "recipient blacklisted");
      return { processed: 1 };
    }

    try {
      const response = await this.transportFactory(context.senderMailbox).sendMail({
        from: this.formatFrom(context.senderMailbox),
        to: context.item.recipientEmail,
        replyTo: context.senderMailbox.replyTo,
        subject: context.item.renderedSubject ?? this.render(context.template.subject, context),
        html: context.item.renderedBody ?? this.render(context.template.body, context),
      });
      const smtpResponse =
        response && typeof response === "object" && "response" in response
          ? String(response.response)
          : null;
      await this.repository.markItemSuccess(context.task.id, context.item.id, now, smtpResponse);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const code =
        error && typeof error === "object" && "code" in error ? String(error.code) : null;
      await this.repository.markItemFailed(context.task.id, context.item.id, now, reason, code);
    }

    const currentTask = await this.repository.getTask(context.item.userId, context.task.id);
    if (currentTask?.status === "pending" || currentTask?.status === "running") {
      await this.repository.scheduleNextPendingItem(
        context.task.id,
        new Date(now.getTime() + context.task.sendIntervalSeconds * 1000),
      );
    }

    return { processed: 1 };
  }

  private async canSend(context: TaskWithSendContext, now: Date) {
    if (context.task.status !== "pending" && context.task.status !== "running") {
      return false;
    }
    const dailyLimit = Math.min(context.task.dailyLimit, context.senderMailbox.dailyLimit);
    return (await this.repository.countSenderMailboxAttemptsToday(context.senderMailbox.id, now)) < dailyLimit;
  }

  private formatFrom(mailbox: SenderMailboxRecord) {
    return mailbox.senderName ? `"${mailbox.senderName}" <${mailbox.email}>` : mailbox.email;
  }

  private render(template: string, context: TaskWithSendContext) {
    const item = context.item;
    const values: Record<string, string | null | undefined> = {
      email: item.recipientEmail,
      name: item.recipientName,
      company: item.recipientCompany,
      country: item.recipientCountry,
    };
    return template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, key: string) => values[key] ?? "");
  }
}
