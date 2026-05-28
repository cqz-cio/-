-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sender_mailboxes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "smtpHost" TEXT NOT NULL,
    "smtpPort" INTEGER NOT NULL,
    "encryption" TEXT NOT NULL,
    "smtpUsername" TEXT NOT NULL,
    "smtpPasswordEncrypted" TEXT NOT NULL,
    "senderName" TEXT,
    "replyTo" TEXT,
    "dailyLimit" INTEGER NOT NULL DEFAULT 100,
    "sendIntervalSeconds" INTEGER NOT NULL DEFAULT 60,
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "lastTestAt" TIMESTAMP(3),
    "lastTestSuccess" BOOLEAN,
    "lastTestMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sender_mailboxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipient_groups" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipient_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipients" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "groupId" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "company" TEXT,
    "country" TEXT,
    "remark" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_templates" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "bodyType" TEXT NOT NULL DEFAULT 'html',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "send_tasks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "senderMailboxId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "recipientGroupId" TEXT,
    "name" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "dailyLimit" INTEGER NOT NULL,
    "sendIntervalSeconds" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "totalCount" INTEGER NOT NULL DEFAULT 0,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "canceledCount" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "stoppedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "send_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "send_task_items" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "recipientId" TEXT,
    "recipientEmail" TEXT NOT NULL,
    "recipientName" TEXT,
    "recipientCompany" TEXT,
    "recipientCountry" TEXT,
    "renderedSubject" TEXT,
    "renderedBody" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scheduledAt" TIMESTAMP(3),
    "sendingStartedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "skippedAt" TIMESTAMP(3),
    "canceledAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "failureCode" TEXT,
    "smtpResponse" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "send_task_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unsubscribe_list" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'link',
    "taskId" TEXT,
    "taskItemId" TEXT,
    "unsubscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unsubscribe_list_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blacklist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blacklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "ip" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "sender_mailboxes_userId_idx" ON "sender_mailboxes"("userId");

-- CreateIndex
CREATE INDEX "sender_mailboxes_userId_status_idx" ON "sender_mailboxes"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sender_mailboxes_userId_email_key" ON "sender_mailboxes"("userId", "email");

-- CreateIndex
CREATE INDEX "recipient_groups_userId_idx" ON "recipient_groups"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "recipient_groups_userId_name_key" ON "recipient_groups"("userId", "name");

-- CreateIndex
CREATE INDEX "recipients_userId_idx" ON "recipients"("userId");

-- CreateIndex
CREATE INDEX "recipients_userId_groupId_idx" ON "recipients"("userId", "groupId");

-- CreateIndex
CREATE UNIQUE INDEX "recipients_userId_email_key" ON "recipients"("userId", "email");

-- CreateIndex
CREATE INDEX "email_templates_userId_idx" ON "email_templates"("userId");

-- CreateIndex
CREATE INDEX "email_templates_userId_name_idx" ON "email_templates"("userId", "name");

-- CreateIndex
CREATE INDEX "send_tasks_userId_idx" ON "send_tasks"("userId");

-- CreateIndex
CREATE INDEX "send_tasks_status_idx" ON "send_tasks"("status");

-- CreateIndex
CREATE INDEX "send_tasks_scheduledAt_idx" ON "send_tasks"("scheduledAt");

-- CreateIndex
CREATE INDEX "send_tasks_userId_status_idx" ON "send_tasks"("userId", "status");

-- CreateIndex
CREATE INDEX "send_tasks_senderMailboxId_idx" ON "send_tasks"("senderMailboxId");

-- CreateIndex
CREATE INDEX "send_task_items_taskId_idx" ON "send_task_items"("taskId");

-- CreateIndex
CREATE INDEX "send_task_items_userId_idx" ON "send_task_items"("userId");

-- CreateIndex
CREATE INDEX "send_task_items_status_idx" ON "send_task_items"("status");

-- CreateIndex
CREATE INDEX "send_task_items_taskId_status_idx" ON "send_task_items"("taskId", "status");

-- CreateIndex
CREATE INDEX "send_task_items_taskId_scheduledAt_idx" ON "send_task_items"("taskId", "scheduledAt");

-- CreateIndex
CREATE INDEX "send_task_items_taskId_status_scheduledAt_idx" ON "send_task_items"("taskId", "status", "scheduledAt");

-- CreateIndex
CREATE INDEX "send_task_items_userId_recipientEmail_idx" ON "send_task_items"("userId", "recipientEmail");

-- CreateIndex
CREATE UNIQUE INDEX "unsubscribe_list_taskItemId_key" ON "unsubscribe_list"("taskItemId");

-- CreateIndex
CREATE INDEX "unsubscribe_list_userId_idx" ON "unsubscribe_list"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "unsubscribe_list_userId_email_key" ON "unsubscribe_list"("userId", "email");

-- CreateIndex
CREATE INDEX "blacklist_userId_idx" ON "blacklist"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "blacklist_userId_email_key" ON "blacklist"("userId", "email");

-- CreateIndex
CREATE INDEX "operation_logs_userId_idx" ON "operation_logs"("userId");

-- AddForeignKey
ALTER TABLE "sender_mailboxes" ADD CONSTRAINT "sender_mailboxes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipient_groups" ADD CONSTRAINT "recipient_groups_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipients" ADD CONSTRAINT "recipients_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipients" ADD CONSTRAINT "recipients_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "recipient_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_tasks" ADD CONSTRAINT "send_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_tasks" ADD CONSTRAINT "send_tasks_senderMailboxId_fkey" FOREIGN KEY ("senderMailboxId") REFERENCES "sender_mailboxes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_tasks" ADD CONSTRAINT "send_tasks_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "email_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_tasks" ADD CONSTRAINT "send_tasks_recipientGroupId_fkey" FOREIGN KEY ("recipientGroupId") REFERENCES "recipient_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_task_items" ADD CONSTRAINT "send_task_items_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "send_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_task_items" ADD CONSTRAINT "send_task_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "send_task_items" ADD CONSTRAINT "send_task_items_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "recipients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unsubscribe_list" ADD CONSTRAINT "unsubscribe_list_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unsubscribe_list" ADD CONSTRAINT "unsubscribe_list_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "send_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unsubscribe_list" ADD CONSTRAINT "unsubscribe_list_taskItemId_fkey" FOREIGN KEY ("taskItemId") REFERENCES "send_task_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blacklist" ADD CONSTRAINT "blacklist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_logs" ADD CONSTRAINT "operation_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
