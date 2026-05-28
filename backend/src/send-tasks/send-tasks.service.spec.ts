import { SendTaskProcessorService } from "./send-task-processor.service";
import { InMemorySendTasksRepository } from "./send-tasks.repository";
import { SendTasksService } from "./send-tasks.service";

describe("SendTasks MVP", () => {
  function createHarness() {
    const repository = new InMemorySendTasksRepository();
    const transport = {
      sendMail: jest.fn().mockResolvedValue({ response: "250 OK" }),
    };
    const transportFactory = jest.fn().mockReturnValue(transport);
    const service = new SendTasksService(repository);
    const processor = new SendTaskProcessorService(repository, transportFactory);

    return { processor, repository, service, transport, transportFactory };
  }

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-05-28T00:00:00.000Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("creates one task item per selected recipient and skips suppressed recipients", async () => {
    const { repository, service } = createHarness();
    repository.seedMailbox({ id: "mailbox-1", userId: "user-1", email: "sender@example.com" });
    repository.seedTemplate({
      id: "template-1",
      userId: "user-1",
      subject: "Hello {{name}}",
      body: "Dear {{company}}",
    });
    repository.seedRecipient({ id: "recipient-1", userId: "user-1", email: "a@example.com", name: "Ann" });
    repository.seedRecipient({ id: "recipient-2", userId: "user-1", email: "b@example.com", company: "Beta" });
    repository.seedRecipient({ id: "recipient-3", userId: "user-1", email: "c@example.com" });
    repository.seedUnsubscribe("user-1", "b@example.com");
    repository.seedBlacklist("user-1", "c@example.com");

    const task = await service.create("user-1", {
      name: "Launch",
      senderMailboxId: "mailbox-1",
      templateId: "template-1",
      recipientIds: ["recipient-1", "recipient-2", "recipient-3"],
      scheduledAt: "2026-05-28T01:00:00.000Z",
      dailyLimit: 10,
      sendIntervalSeconds: 30,
    });

    expect(task).toMatchObject({ totalCount: 3, skippedCount: 2, status: "pending" });
    await expect(service.listItems("user-1", task.id)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          recipientEmail: "a@example.com",
          renderedSubject: "Hello Ann",
          renderedBody: "Dear ",
          status: "pending",
        }),
        expect.objectContaining({
          recipientEmail: "b@example.com",
          status: "skipped",
          failureReason: "recipient unsubscribed",
        }),
        expect.objectContaining({
          recipientEmail: "c@example.com",
          status: "skipped",
          failureReason: "recipient blacklisted",
        }),
      ]),
    );
  });

  it("pauses, resumes, and stops tasks without leaking pending sends", async () => {
    const { repository, service } = createHarness();
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      status: "running",
      items: [{ email: "a@example.com" }, { email: "b@example.com" }],
    });

    await expect(service.pause("user-1", task.id)).resolves.toMatchObject({ status: "paused" });
    await expect(service.resume("user-1", task.id)).resolves.toMatchObject({ status: "running" });
    await expect(service.stop("user-1", task.id)).resolves.toMatchObject({
      status: "stopped",
      canceledCount: 2,
    });
    await expect(service.listItems("user-1", task.id)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "canceled" }),
        expect.objectContaining({ status: "canceled" }),
      ]),
    );
  });

  it("sends one due item per process call and schedules the next pending item by interval", async () => {
    const { processor, repository, transport } = createHarness();
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      senderMailbox: { email: "sender@example.com", senderName: "Sales", replyTo: "reply@example.com" },
      template: { subject: "Hi {{name}}", body: "Body for {{email}}" },
      sendIntervalSeconds: 45,
      scheduledAt: new Date("2026-05-28T00:00:00.000Z"),
      items: [
        { email: "a@example.com", name: "Ann", scheduledAt: new Date("2026-05-28T00:00:00.000Z") },
        { email: "b@example.com", name: "Ben", scheduledAt: new Date("2026-05-28T00:00:00.000Z") },
      ],
    });

    const result = await processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));

    expect(result).toEqual({ processed: 1 });
    expect(transport.sendMail).toHaveBeenCalledTimes(1);
    expect(transport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '"Sales" <sender@example.com>',
        replyTo: "reply@example.com",
        to: "a@example.com",
        subject: "Hi Ann",
        html: "Body for a@example.com",
      }),
    );
    const items = await repository.listItems("user-1", task.id);
    expect(items.find((item) => item.recipientEmail === "a@example.com")).toMatchObject({
      status: "success",
      smtpResponse: "250 OK",
    });
    expect(items.find((item) => item.recipientEmail === "b@example.com")?.scheduledAt).toEqual(
      new Date("2026-05-28T00:00:45.000Z"),
    );
  });

  it("does not revive a paused task or schedule another item after an in-flight send finishes", async () => {
    const { processor, repository, service, transport } = createHarness();
    let finishSend!: () => void;
    transport.sendMail.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSend = () => resolve({ response: "250 OK" });
      }),
    );
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      sendIntervalSeconds: 45,
      scheduledAt: new Date("2026-05-28T00:00:00.000Z"),
      items: [
        { email: "first@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") },
        { email: "second@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") },
      ],
    });

    const processing = processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));
    await Promise.resolve();
    await service.pause("user-1", task.id);
    finishSend();
    await processing;

    await expect(service.get("user-1", task.id)).resolves.toMatchObject({ status: "paused" });
    const items = await service.listItems("user-1", task.id);
    expect(items.find((item) => item.recipientEmail === "second@example.com")?.scheduledAt).toEqual(
      new Date("2026-05-28T00:00:00.000Z"),
    );
  });

  it("records smtp failures and exposes failed export as JSON-ready data", async () => {
    const { processor, repository, service, transport } = createHarness();
    transport.sendMail.mockRejectedValueOnce(Object.assign(new Error("Mailbox unavailable"), { code: "550" }));
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      items: [{ email: "bad@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") }],
    });

    await processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));

    await expect(service.failedExport("user-1", task.id)).resolves.toEqual([
      { email: "bad@example.com", reason: "Mailbox unavailable" },
    ]);
    await expect(service.get("user-1", task.id)).resolves.toMatchObject({ failedCount: 1 });
  });

  it("does not increment terminal counts twice for the same item", async () => {
    const { repository, service } = createHarness();
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      items: [{ email: "once@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") }],
    });
    const [item] = await repository.listItems("user-1", task.id);

    await repository.markItemSuccess(task.id, item.id, new Date("2026-05-28T00:00:00.000Z"), "250 OK");
    await repository.markItemSuccess(task.id, item.id, new Date("2026-05-28T00:00:01.000Z"), "250 OK");

    await expect(service.get("user-1", task.id)).resolves.toMatchObject({
      successCount: 1,
      status: "completed",
    });
  });

  it("respects the task daily limit", async () => {
    const { processor, repository, transport } = createHarness();
    repository.seedTaskWithItems({
      userId: "user-1",
      dailyLimit: 1,
      items: [
        {
          email: "already-sent@example.com",
          status: "success",
          sentAt: new Date("2026-05-28T00:00:00.000Z"),
        },
        { email: "a@example.com", scheduledAt: new Date("2026-05-28T00:01:00.000Z") },
      ],
    });

    await expect(processor.processDueItems(new Date("2026-05-28T00:01:00.000Z"))).resolves.toEqual({
      processed: 0,
    });
    expect(transport.sendMail).not.toHaveBeenCalled();
  });

  it("respects the sender mailbox daily limit across tasks", async () => {
    const { processor, repository, transport } = createHarness();
    const senderMailbox = { id: "mailbox-shared", email: "shared@example.com" };
    repository.seedTaskWithItems({
      userId: "user-1",
      dailyLimit: 1,
      senderMailbox,
      items: [
        {
          email: "already-sent@example.com",
          status: "success",
          sentAt: new Date("2026-05-28T00:00:00.000Z"),
        },
      ],
    });
    repository.seedTaskWithItems({
      userId: "user-1",
      dailyLimit: 1,
      senderMailbox,
      items: [{ email: "next@example.com", scheduledAt: new Date("2026-05-28T00:01:00.000Z") }],
    });

    await expect(processor.processDueItems(new Date("2026-05-28T00:01:00.000Z"))).resolves.toEqual({
      processed: 0,
    });
    expect(transport.sendMail).not.toHaveBeenCalled();
  });

  it("caps task daily limit at the sender mailbox daily limit", async () => {
    const { processor, repository, service, transport } = createHarness();
    repository.seedMailbox({
      id: "mailbox-1",
      userId: "user-1",
      email: "sender@example.com",
      dailyLimit: 1,
    });
    repository.seedTemplate({ id: "template-1", userId: "user-1", subject: "Hello", body: "Body" });
    repository.seedRecipient({ id: "recipient-1", userId: "user-1", email: "a@example.com" });
    repository.seedRecipient({ id: "recipient-2", userId: "user-1", email: "b@example.com" });

    const task = await service.create("user-1", {
      name: "Capped",
      senderMailboxId: "mailbox-1",
      templateId: "template-1",
      recipientIds: ["recipient-1", "recipient-2"],
      dailyLimit: 10,
      scheduledAt: "2026-05-28T00:00:00.000Z",
    });

    expect(task.dailyLimit).toBe(1);
    await processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));
    await processor.processDueItems(new Date("2026-05-28T00:01:00.000Z"));
    expect(transport.sendMail).toHaveBeenCalledTimes(1);
  });

  it("does not send the same due item twice when processors race", async () => {
    const { processor, repository, transport } = createHarness();
    repository.seedTaskWithItems({
      userId: "user-1",
      items: [{ email: "race@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") }],
    });

    await Promise.all([
      processor.processDueItems(new Date("2026-05-28T00:00:00.000Z")),
      processor.processDueItems(new Date("2026-05-28T00:00:00.000Z")),
    ]);

    expect(transport.sendMail).toHaveBeenCalledTimes(1);
  });

  it("marks a task completed once every item is terminal", async () => {
    const { processor, repository, service } = createHarness();
    const task = repository.seedTaskWithItems({
      userId: "user-1",
      items: [{ email: "done@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") }],
    });

    await processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));

    await expect(service.get("user-1", task.id)).resolves.toMatchObject({
      status: "completed",
      completedAt: new Date("2026-05-28T00:00:00.000Z"),
    });
  });

  it("marks a newly created task completed when every recipient is suppressed", async () => {
    const { repository, service } = createHarness();
    repository.seedMailbox({ id: "mailbox-1", userId: "user-1", email: "sender@example.com" });
    repository.seedTemplate({ id: "template-1", userId: "user-1", subject: "Hello", body: "Body" });
    repository.seedRecipient({ id: "recipient-1", userId: "user-1", email: "skip@example.com" });
    repository.seedUnsubscribe("user-1", "skip@example.com");

    const task = await service.create("user-1", {
      name: "Suppressed",
      senderMailboxId: "mailbox-1",
      templateId: "template-1",
      recipientIds: ["recipient-1"],
    });

    expect(task).toMatchObject({ status: "completed", totalCount: 1, skippedCount: 1 });
    expect(task.completedAt).toBeInstanceOf(Date);
  });

  it("rejects invalid task state transitions", async () => {
    const { repository, service } = createHarness();
    const completed = repository.seedTaskWithItems({
      userId: "user-1",
      status: "completed",
      items: [{ email: "done@example.com", status: "success" }],
    });
    const stopped = repository.seedTaskWithItems({
      userId: "user-1",
      status: "stopped",
      items: [{ email: "stopped@example.com", status: "canceled" }],
    });

    await expect(service.resume("user-1", completed.id)).rejects.toThrow("cannot be resumed");
    await expect(service.pause("user-1", stopped.id)).rejects.toThrow("cannot be paused");
    await expect(service.stop("user-1", completed.id)).rejects.toThrow("cannot be stopped");
  });

  it("recovers pending and stale sending items after worker restart", async () => {
    const { processor, repository, transport } = createHarness();
    repository.seedTaskWithItems({
      userId: "user-1",
      items: [
        { email: "pending@example.com", scheduledAt: new Date("2026-05-28T00:00:00.000Z") },
        {
          email: "stale@example.com",
          status: "sending",
          scheduledAt: new Date("2026-05-28T00:00:00.000Z"),
          sendingStartedAt: new Date("2026-05-27T23:00:00.000Z"),
          lockedAt: new Date("2026-05-27T23:00:00.000Z"),
        },
      ],
    });

    await processor.processDueItems(new Date("2026-05-28T00:00:00.000Z"));
    await processor.processDueItems(new Date("2026-05-28T00:00:01.000Z"));

    expect(transport.sendMail).toHaveBeenCalledTimes(2);
  });
});
