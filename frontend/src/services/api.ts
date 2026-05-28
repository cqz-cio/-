import { AuthResult, PublicUser, clearAccessToken, getAccessToken } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

interface RequestOptions extends Omit<RequestInit, "body" | "method"> {
  body?: unknown;
  method?: HttpMethod;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function isUnauthorizedError(error: unknown) {
  return error instanceof ApiRequestError && error.status === 401;
}

function buildUrl(path: string) {
  return `${API_BASE_URL}${path}`;
}

function normalizeError(body: ApiErrorBody, fallback: string) {
  if (Array.isArray(body.message)) return body.message.join("；");
  if (typeof body.message === "string" && /^Cannot (GET|POST|PUT|PATCH|DELETE) /i.test(body.message)) {
    return fallback;
  }
  return body.message || body.error || fallback;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getAccessToken();
  const body = options.body instanceof FormData ? options.body : options.body ? JSON.stringify(options.body) : undefined;

  if (body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(buildUrl(path), {
    ...options,
    body,
    headers,
  });

  if (!response.ok) {
    const fallback =
      response.status === 404
        ? "接口未找到，请确认后端 API 已启动并已重启到最新版本"
        : `请求失败（${response.status}）`;
    try {
      const contentType = response.headers.get("Content-Type") ?? "";
      const message = contentType.includes("application/json")
        ? normalizeError((await response.json()) as ApiErrorBody, fallback)
        : (await response.text()) || fallback;
      if (response.status === 401) {
        clearAccessToken();
      }
      throw new ApiRequestError(response.status === 401 ? "登录已失效，请重新登录" : message, response.status);
    } catch (error) {
      if (error instanceof ApiRequestError) throw error;
      if (response.status === 401) {
        clearAccessToken();
        throw new ApiRequestError("登录已失效，请重新登录", response.status);
      }
      if (error instanceof Error) throw error;
      throw new ApiRequestError(fallback, response.status);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

async function download(path: string): Promise<Blob> {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(buildUrl(path), { headers });
  if (!response.ok) {
    if (response.status === 401) {
      clearAccessToken();
      throw new ApiRequestError("登录已失效，请重新登录", response.status);
    }
    throw new ApiRequestError(`导出失败（${response.status}）`, response.status);
  }

  return response.blob();
}

export async function getHealth() {
  const response = await fetch(buildUrl("/health"));

  if (!response.ok) {
    throw new Error("Health check failed");
  }

  return response.json();
}

export function register(input: { email: string; password: string; name?: string }) {
  return request<AuthResult>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export function login(input: { email: string; password: string }) {
  return request<AuthResult>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export function getMe() {
  return request<PublicUser>("/me");
}

export interface SenderMailboxInput {
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: "SSL" | "STARTTLS" | "TLS" | "NONE";
  smtpUsername: string;
  smtpPassword: string;
  senderName?: string;
  replyTo?: string;
  dailyLimit?: number;
  sendIntervalSeconds?: number;
  testTo?: string;
}

export interface SenderMailbox {
  id: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  encryption: SenderMailboxInput["encryption"];
  smtpUsername: string;
  senderName: string | null;
  replyTo: string | null;
  dailyLimit: number;
  sendIntervalSeconds: number;
  status: "unverified" | "verified" | "failed" | "disabled";
  lastTestAt: string | null;
  lastTestSuccess: boolean | null;
  lastTestMessage: string | null;
}

export interface RecipientGroup {
  id: string;
  name: string;
  description?: string | null;
  recipientCount?: number;
}

export interface Recipient {
  id: string;
  email: string;
  name?: string | null;
  company?: string | null;
  groupId?: string | null;
  groupName?: string | null;
  group?: RecipientGroup | null;
  status?: string;
  createdAt?: string;
}

export interface RecipientImportResult {
  total: number;
  imported: number;
  duplicate: number;
  invalid: number;
  skipped: number;
  errors: Array<{ row?: number; email?: string; reason?: string }>;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplatePreviewResult {
  subject: string;
  body: string;
  variables?: Record<string, string>;
}

export interface SendTask {
  id: string;
  name: string;
  status: "draft" | "pending" | "running" | "paused" | "stopped" | "completed" | "failed";
  senderMailboxId?: string;
  senderEmail?: string;
  templateId?: string;
  templateName?: string;
  groupId?: string | null;
  scheduledAt?: string | null;
  sendIntervalSeconds?: number;
  dailyLimit?: number;
  totalCount?: number;
  successCount?: number;
  failedCount?: number;
  skippedCount?: number;
  canceledCount?: number;
  createdAt?: string;
}

export interface SendTaskItem {
  id: string;
  recipientEmail: string;
  recipientName?: string | null;
  status: "pending" | "sending" | "success" | "failed" | "skipped" | "canceled";
  errorMessage?: string | null;
  failureReason?: string | null;
  smtpResponse?: string | null;
  sentAt?: string | null;
  createdAt?: string;
}

interface RawRecipientImportResult {
  importedCount: number;
  duplicateCount: number;
  invalidRows: Array<{ index: number; email: string; reason: string }>;
}

interface RawTemplatePreviewResult {
  renderedSubject: string;
  renderedBody: string;
}

interface FailedRecipientRow {
  email: string;
  reason: string | null;
}

interface ParsedRecipient {
  email: string;
  name: string | undefined;
  company: string | undefined;
  country: string | undefined;
  remark: string | undefined;
}

export interface SuppressionEntry {
  id: string;
  email: string;
  reason?: string | null;
  createdAt?: string;
}

export function testSenderMailbox(input: SenderMailboxInput) {
  return request<{ verified: boolean; message: string }>("/sender-mailboxes/test", {
    method: "POST",
    body: input,
  });
}

export function createSenderMailbox(input: SenderMailboxInput) {
  return request<SenderMailbox>("/sender-mailboxes", {
    method: "POST",
    body: input,
  });
}

export function listSenderMailboxes() {
  return request<SenderMailbox[]>("/sender-mailboxes");
}

export async function importRecipients(input: { file?: File | null; text?: string; groupId?: string; groupName?: string }) {
  const sourceText = input.file ? await input.file.text() : input.text ?? "";
  const recipients = parseRecipients(sourceText);

  if (input.file) {
    // The backend MVP accepts parsed recipient rows. Keep parsing client-side to avoid
    // adding upload middleware before the import rules are finalized.
  }

  const result = await request<RawRecipientImportResult>("/recipients/import", {
    method: "POST",
    body: { recipients, groupId: input.groupId, groupName: input.groupName },
  });

  return {
    total: recipients.length,
    imported: result.importedCount,
    duplicate: result.duplicateCount,
    invalid: result.invalidRows.length,
    skipped: 0,
    errors: result.invalidRows.map((row) => ({
      row: row.index + 1,
      email: row.email,
      reason: row.reason,
    })),
  };
}

export function listRecipients() {
  return request<Recipient[]>("/recipients");
}

export function listRecipientGroups() {
  return request<RecipientGroup[]>("/recipient-groups");
}

export function listTemplates() {
  return request<EmailTemplate[]>("/templates");
}

export function createTemplate(input: { name: string; subject: string; body: string }) {
  return request<EmailTemplate>("/templates", { method: "POST", body: input });
}

export function previewTemplate(id: string, variables: Record<string, string>) {
  return request<RawTemplatePreviewResult>(`/templates/${id}/preview`, { method: "POST", body: { variables } }).then(
    (result) => ({
      subject: result.renderedSubject,
      body: result.renderedBody,
      variables,
    }),
  );
}

export function listSendTasks() {
  return request<SendTask[]>("/send-tasks");
}

export function createSendTask(input: {
  name: string;
  senderMailboxId: string;
  templateId: string;
  groupId?: string;
  scheduledAt?: string;
  sendIntervalSeconds: number;
  dailyLimit: number;
}) {
  return request<SendTask>("/send-tasks", {
    method: "POST",
    body: {
      name: input.name,
      senderMailboxId: input.senderMailboxId,
      templateId: input.templateId,
      recipientGroupId: input.groupId,
      scheduledAt: input.scheduledAt,
      sendIntervalSeconds: input.sendIntervalSeconds,
      dailyLimit: input.dailyLimit,
    },
  });
}

export function listSendTaskItems(taskId: string) {
  return request<SendTaskItem[]>(`/send-tasks/${taskId}/items`);
}

export function pauseSendTask(taskId: string) {
  return request<SendTask>(`/send-tasks/${taskId}/pause`, { method: "POST" });
}

export function resumeSendTask(taskId: string) {
  return request<SendTask>(`/send-tasks/${taskId}/resume`, { method: "POST" });
}

export function stopSendTask(taskId: string) {
  return request<SendTask>(`/send-tasks/${taskId}/stop`, { method: "POST" });
}

export async function exportFailedRecipients(taskId: string) {
  const rows = await request<FailedRecipientRow[]>(`/send-tasks/${taskId}/failed-export`);
  const csv = ["email,reason", ...rows.map((row) => `${escapeCsv(row.email)},${escapeCsv(row.reason ?? "")}`)].join("\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}

export function listUnsubscribeList() {
  return request<SuppressionEntry[]>("/unsubscribe-list");
}

export function addUnsubscribeEntry(input: { email: string; reason?: string }) {
  return request<SuppressionEntry>("/unsubscribe-list", { method: "POST", body: input });
}

export function listBlacklist() {
  return request<SuppressionEntry[]>("/blacklist");
}

export function addBlacklistEntry(input: { email: string; reason?: string }) {
  return request<SuppressionEntry>("/blacklist", { method: "POST", body: input });
}

function parseRecipients(sourceText: string) {
  return sourceText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const columns = splitCsvLine(line);
      const [email, name, company, country, remark] = columns;
      if (index === 0 && email?.toLowerCase() === "email") {
        return null;
      }
      return {
        email: email ?? "",
        name: emptyToUndefined(name),
        company: emptyToUndefined(company),
        country: emptyToUndefined(country),
        remark: emptyToUndefined(remark),
      };
    })
    .filter((row): row is ParsedRecipient => Boolean(row));
}

function splitCsvLine(line: string) {
  return line.split(",").map((value) => value.trim());
}

function emptyToUndefined(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

function escapeCsv(value: string) {
  if (!/[",\n\r]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}
