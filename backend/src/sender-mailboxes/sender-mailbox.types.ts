export type MailboxEncryption = "SSL" | "STARTTLS" | "TLS" | "NONE";
export type SenderMailboxStatus = "unverified" | "verified" | "failed" | "disabled";

export interface SenderMailbox {
  id: string;
  userId: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: MailboxEncryption;
  smtpUsername: string;
  smtpPasswordEncrypted: string;
  senderName: string | null;
  replyTo: string | null;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: SenderMailboxStatus;
  lastTestAt: Date | null;
  lastTestSuccess: boolean | null;
  lastTestMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicSenderMailbox {
  id: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: MailboxEncryption;
  smtpUsername: string;
  senderName: string | null;
  replyTo: string | null;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: SenderMailboxStatus;
  lastTestAt: Date | null;
  lastTestSuccess: boolean | null;
  lastTestMessage: string | null;
}

export interface SenderMailboxInput {
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: MailboxEncryption;
  smtpUsername: string;
  smtpPassword: string;
  senderName?: string;
  replyTo?: string;
  dailyLimit?: number;
  sendIntervalSeconds?: number;
  testTo?: string;
}
