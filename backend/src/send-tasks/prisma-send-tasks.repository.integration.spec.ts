import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { PrismaSendTasksRepository } from "./send-tasks.repository";

function loadRootDatabaseUrl() {
  if (process.env.DATABASE_URL) return;
  const envPath = resolve(__dirname, "../../../.env");
  if (!existsSync(envPath)) return;

  for (const rawLine of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    if (key !== "DATABASE_URL") continue;
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env.DATABASE_URL = value;
    break;
  }
}

loadRootDatabaseUrl();

const describeIfDatabase = process.env.DATABASE_URL ? describe : describe.skip;

describeIfDatabase("PrismaSendTasksRepository integration", () => {
  const prisma = new PrismaService();
  const repository = new PrismaSendTasksRepository(prisma);
  const testIds: string[] = [];

  async function createTaskWithItem(input?: {
    taskStatus?: string;
    itemStatus?: string;
    lockedAt?: Date | null;
    sendingStartedAt?: Date | null;
  }) {
    const suffix = randomUUID();
    const userId = `codex-user-${suffix}`;
    const mailboxId = `codex-mailbox-${suffix}`;
    const templateId = `codex-template-${suffix}`;
    const taskId = `codex-task-${suffix}`;
    const itemId = `codex-item-${suffix}`;
    testIds.push(userId);

    await prisma.user.create({
      data: {
        id: userId,
        email: `${suffix}@example.test`,
        passwordHash: "scrypt$test$hash",
      },
    });
    await prisma.senderMailbox.create({
      data: {
        id: mailboxId,
        userId,
        email: `sender-${suffix}@example.test`,
        smtpHost: "smtp.example.test",
        smtpPort: 465,
        encryption: "SSL",
        smtpUsername: `sender-${suffix}@example.test`,
        smtpPasswordEncrypted: "encrypted",
        dailyLimit: 100,
        sendIntervalSeconds: 60,
        status: "verified",
      },
    });
    await prisma.emailTemplate.create({
      data: {
        id: templateId,
        userId,
        name: "Template",
        subject: "Hello",
        body: "Body",
      },
    });
    await prisma.sendTask.create({
      data: {
        id: taskId,
        userId,
        senderMailboxId: mailboxId,
        templateId,
        name: "Task",
        scheduledAt: new Date("2026-05-28T00:00:00.000Z"),
        dailyLimit: 100,
        sendIntervalSeconds: 60,
        status: input?.taskStatus ?? "running",
        totalCount: 1,
      },
    });
    await prisma.sendTaskItem.create({
      data: {
        id: itemId,
        taskId,
        userId,
        recipientEmail: `recipient-${suffix}@example.test`,
        status: input?.itemStatus ?? "pending",
        scheduledAt: new Date("2026-05-28T00:00:00.000Z"),
        sendingStartedAt: input?.sendingStartedAt ?? null,
        lockedAt: input?.lockedAt ?? null,
      },
    });

    return { userId, taskId, itemId };
  }

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ where: { id: { in: testIds.splice(0) } } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("allows only one concurrent claim for a pending send item", async () => {
    const { itemId } = await createTaskWithItem();

    const results = await Promise.all([
      repository.claimItemForSending(itemId, new Date("2026-05-28T00:00:00.000Z")),
      repository.claimItemForSending(itemId, new Date("2026-05-28T00:00:00.000Z")),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    await expect(prisma.sendTaskItem.findUnique({ where: { id: itemId } })).resolves.toMatchObject({
      status: "sending",
      lockedAt: new Date("2026-05-28T00:00:00.000Z"),
    });
  });

  it("reclaims stale sending items but not fresh sending items", async () => {
    const stale = await createTaskWithItem({
      itemStatus: "sending",
      lockedAt: new Date("2026-05-28T00:00:00.000Z"),
      sendingStartedAt: new Date("2026-05-28T00:00:00.000Z"),
    });
    const fresh = await createTaskWithItem({
      itemStatus: "sending",
      lockedAt: new Date("2026-05-28T00:20:00.000Z"),
      sendingStartedAt: new Date("2026-05-28T00:20:00.000Z"),
    });

    await expect(repository.claimItemForSending(stale.itemId, new Date("2026-05-28T00:20:00.000Z"))).resolves.toBe(true);
    await expect(repository.claimItemForSending(fresh.itemId, new Date("2026-05-28T00:20:00.000Z"))).resolves.toBe(false);
  });

  it("does not increment terminal counts twice for the same item", async () => {
    const { userId, taskId, itemId } = await createTaskWithItem({ itemStatus: "sending" });

    await repository.markItemSuccess(taskId, itemId, new Date("2026-05-28T00:00:00.000Z"), "250 OK");
    await repository.markItemSuccess(taskId, itemId, new Date("2026-05-28T00:00:01.000Z"), "250 OK");

    await expect(repository.getTask(userId, taskId)).resolves.toMatchObject({
      status: "completed",
      successCount: 1,
    });
  });

  it("does not revive paused tasks when an in-flight item finishes", async () => {
    const { userId, taskId, itemId } = await createTaskWithItem({
      taskStatus: "paused",
      itemStatus: "sending",
    });

    await repository.markItemSuccess(taskId, itemId, new Date("2026-05-28T00:00:00.000Z"), "250 OK");

    await expect(repository.getTask(userId, taskId)).resolves.toMatchObject({
      status: "completed",
      successCount: 1,
    });
  });
});
