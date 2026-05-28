export type SendTaskStatus = "draft" | "pending" | "running" | "paused" | "stopped" | "completed" | "failed";
export type SendTaskItemStatus = "pending" | "sending" | "success" | "failed" | "skipped" | "canceled";

export interface SendTaskCreateInput {
  name: string;
  senderMailboxId: string;
  templateId: string;
  recipientGroupId?: string;
  recipientIds?: string[];
  scheduledAt?: string | Date;
  dailyLimit?: number;
  sendIntervalSeconds?: number;
}

export interface SendTaskRecord {
  id: string;
  userId: string;
  senderMailboxId: string;
  templateId: string;
  recipientGroupId?: string | null;
  name: string;
  scheduledAt: Date;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: SendTaskStatus;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  canceledCount: number;
  lastSentAt?: Date | null;
  startedAt?: Date | null;
  pausedAt?: Date | null;
  stoppedAt?: Date | null;
  completedAt?: Date | null;
  failureReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SendTaskItemRecord {
  id: string;
  taskId: string;
  userId: string;
  recipientId?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  recipientCompany?: string | null;
  recipientCountry?: string | null;
  renderedSubject?: string | null;
  renderedBody?: string | null;
  status: SendTaskItemStatus;
  scheduledAt?: Date | null;
  sendingStartedAt?: Date | null;
  sentAt?: Date | null;
  failedAt?: Date | null;
  skippedAt?: Date | null;
  canceledAt?: Date | null;
  failureReason?: string | null;
  failureCode?: string | null;
  smtpResponse?: string | null;
  retryCount: number;
  lockedAt?: Date | null;
  lockedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SenderMailboxRecord {
  id: string;
  userId: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: string;
  smtpUsername: string;
  smtpPasswordEncrypted: string;
  senderName?: string | null;
  replyTo?: string | null;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: string;
}

export interface EmailTemplateRecord {
  id: string;
  userId: string;
  name: string;
  subject: string;
  body: string;
  bodyType: string;
}

export interface RecipientRecord {
  id: string;
  userId: string;
  groupId?: string | null;
  email: string;
  name?: string | null;
  company?: string | null;
  country?: string | null;
  status: string;
}

export interface TaskWithSendContext {
  task: SendTaskRecord;
  item: SendTaskItemRecord;
  senderMailbox: SenderMailboxRecord;
  template: EmailTemplateRecord;
}

export interface CreateTaskRepositoryInput {
  task: Omit<SendTaskRecord, "id" | "createdAt" | "updatedAt">;
  items: Array<Omit<SendTaskItemRecord, "id" | "createdAt" | "updatedAt" | "retryCount">>;
}

export interface FailedExportRow {
  email: string;
  reason: string | null;
}
