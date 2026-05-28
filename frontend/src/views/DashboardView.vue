<template>
  <main class="shell">
    <aside class="sidebar">
      <strong>邮件发送系统</strong>
      <nav>
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" :class="{ active: route.path === item.path }">
          {{ item.label }}
        </RouterLink>
      </nav>
    </aside>

    <section class="content">
      <header class="header">
        <div>
          <h1>{{ pageTitle }}</h1>
          <p>{{ pageDescription }}</p>
        </div>
        <div class="account">
          <span>{{ currentUserLabel }}</span>
          <button class="link-button" type="button" @click="logout">退出</button>
        </div>
      </header>

      <section v-if="statusMessage" class="notice" :class="{ error: statusError }">{{ statusMessage }}</section>

      <section v-if="section === 'dashboard'" class="stack">
        <div class="metrics">
          <article v-for="metric in metrics" :key="metric.label" class="metric">
            <span>{{ metric.label }}</span>
            <strong>{{ metric.value }}</strong>
          </article>
        </div>
        <section class="panel">
          <h2>发送安全配置</h2>
          <div class="rule-grid">
            <p>每个收件人独立发送一封邮件。</p>
            <p>发送任务会跳过退订名单和黑名单。</p>
            <p>任务创建时必须配置单封间隔和每日上限。</p>
            <p>失败邮件可以在任务明细中查看原因并导出。</p>
          </div>
        </section>
        <section class="panel">
          <div class="panel-title">
            <h2>最近任务</h2>
            <button class="secondary" type="button" @click="loadAll">刷新</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>任务</th>
                  <th>状态</th>
                  <th>成功</th>
                  <th>失败</th>
                  <th>剩余</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="task in tasks.slice(0, 5)" :key="task.id">
                  <td>{{ task.name }}</td>
                  <td><span class="badge">{{ task.status }}</span></td>
                  <td>{{ task.successCount ?? 0 }}</td>
                  <td>{{ task.failedCount ?? 0 }}</td>
                  <td>{{ getTaskRemainingCount(task) }}</td>
                </tr>
                <tr v-if="tasks.length === 0">
                  <td colspan="5">暂无发送任务。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </section>

      <section v-else-if="section === 'mailboxes'" class="grid two">
        <form class="panel form-grid" @submit.prevent="saveMailbox">
          <div class="full panel-title">
            <h2>绑定发信邮箱</h2>
            <span class="hint">保存成功后会清空授权码输入框，不会回显。</span>
          </div>
          <label>
            邮箱地址
            <input v-model="mailboxForm.email" type="email" placeholder="marketing@example.com" />
          </label>
          <label>
            SMTP 服务器
            <input v-model="mailboxForm.smtpHost" type="text" placeholder="smtp.example.com" />
          </label>
          <label>
            SMTP 端口
            <input v-model.number="mailboxForm.smtpPort" type="number" min="1" max="65535" />
          </label>
          <label>
            加密方式
            <select v-model="mailboxForm.encryption">
              <option value="SSL">SSL</option>
              <option value="STARTTLS">STARTTLS</option>
              <option value="TLS">TLS</option>
              <option value="NONE">无</option>
            </select>
          </label>
          <label>
            SMTP 账号
            <input v-model="mailboxForm.smtpUsername" type="text" autocomplete="off" placeholder="通常是邮箱地址" />
          </label>
          <label>
            SMTP 授权码
            <input v-model="mailboxForm.smtpPassword" type="password" autocomplete="new-password" placeholder="授权码或应用专用密码" />
          </label>
          <label>
            发件人名称
            <input v-model="mailboxForm.senderName" type="text" placeholder="Marketing" />
          </label>
          <label>
            回复邮箱
            <input v-model="mailboxForm.replyTo" type="email" placeholder="sales@example.com" />
          </label>
          <label>
            每日发送上限
            <input v-model.number="mailboxForm.dailyLimit" type="number" min="1" />
          </label>
          <label>
            单封发送间隔（秒）
            <input v-model.number="mailboxForm.sendIntervalSeconds" type="number" min="1" />
          </label>
          <label class="full">
            测试收件邮箱
            <input v-model="mailboxForm.testTo" type="email" placeholder="test@example.com" />
          </label>
          <div class="full actions">
            <button type="button" class="secondary" :disabled="mailboxLoading" @click="testMailbox">测试连接和邮件</button>
            <button type="submit" :disabled="mailboxLoading">保存邮箱</button>
          </div>
        </form>

        <section class="panel">
          <div class="panel-title">
            <h2>已绑定邮箱</h2>
            <button class="secondary" type="button" @click="loadMailboxes">刷新</button>
          </div>
          <article v-for="mailbox in mailboxes" :key="mailbox.id" class="list-item">
            <strong>{{ mailbox.email }}</strong>
            <span>{{ mailbox.smtpHost }}:{{ mailbox.smtpPort }} / {{ mailbox.encryption }}</span>
            <span>每日上限 {{ mailbox.dailyLimit }}，间隔 {{ mailbox.sendIntervalSeconds }} 秒</span>
            <span class="badge">{{ mailbox.status }}</span>
            <small v-if="mailbox.lastTestMessage">{{ mailbox.lastTestMessage }}</small>
          </article>
          <p v-if="mailboxes.length === 0" class="empty">暂无发信邮箱。</p>
        </section>
      </section>

      <section v-else-if="section === 'recipients'" class="grid two">
        <form class="panel" @submit.prevent="submitRecipientImport">
          <h2>导入收件人</h2>
          <label>
            选择分组
            <select v-model="recipientImport.groupId">
              <option value="">不指定分组</option>
              <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
            </select>
          </label>
          <label>
            新分组名称
            <input v-model="recipientImport.groupName" type="text" placeholder="例如 2026 春季展会" />
          </label>
          <label>
            CSV / TXT 文件
            <input type="file" accept=".csv,.txt" @change="pickRecipientFile" />
          </label>
          <label>
            或粘贴邮箱列表
            <textarea v-model="recipientImport.text" rows="8" placeholder="email,name,company&#10;anna@example.com,Anna,Example Ltd"></textarea>
          </label>
          <div class="actions">
            <button type="submit">导入并校验</button>
            <button class="secondary" type="button" @click="loadRecipients">刷新列表</button>
          </div>
          <div v-if="importResult" class="result">
            <span>总数 {{ importResult.total ?? "-" }}</span>
            <span>成功 {{ importResult.imported ?? "-" }}</span>
            <span>重复 {{ importResult.duplicate ?? "-" }}</span>
            <span>无效 {{ importResult.invalid ?? "-" }}</span>
            <span>跳过 {{ importResult.skipped ?? "-" }}</span>
          </div>
        </form>

        <section class="panel">
          <div class="panel-title">
            <h2>收件人列表</h2>
            <span class="hint">{{ recipients.length }} 个收件人</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>邮箱</th>
                  <th>姓名</th>
                  <th>公司</th>
                  <th>分组</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="recipient in recipients" :key="recipient.id">
                  <td>{{ recipient.email }}</td>
                  <td>{{ recipient.name || "-" }}</td>
                  <td>{{ recipient.company || "-" }}</td>
                  <td>{{ getRecipientGroupName(recipient) }}</td>
                </tr>
                <tr v-if="recipients.length === 0">
                  <td colspan="4">暂无收件人。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </section>

      <section v-else-if="section === 'templates'" class="grid two">
        <form class="panel" @submit.prevent="saveTemplate">
          <h2>创建邮件模板</h2>
          <label>
            模板名称
            <input v-model="templateForm.name" type="text" placeholder="新品介绍模板" />
          </label>
          <label>
            邮件标题
            <input v-model="templateForm.subject" type="text" placeholder="Hello {{name}}, new catalog for you" />
          </label>
          <label>
            正文
            <textarea v-model="templateForm.body" rows="10" placeholder="Hi {{name}}, ..."></textarea>
          </label>
          <div class="actions">
            <button type="submit">保存模板</button>
            <button class="secondary" type="button" @click="loadTemplates">刷新模板</button>
          </div>
        </form>

        <section class="panel">
          <h2>模板预览</h2>
          <label>
            模板
            <select v-model="selectedTemplateId">
              <option value="">请选择模板</option>
              <option v-for="template in templates" :key="template.id" :value="template.id">{{ template.name }}</option>
            </select>
          </label>
          <label>
            变量值（每行 key=value）
            <textarea v-model="previewVariablesText" rows="5" placeholder="name=Anna&#10;company=Example Ltd"></textarea>
          </label>
          <div class="actions">
            <button type="button" @click="runTemplatePreview">生成预览</button>
          </div>
          <article v-if="previewResult" class="preview">
            <strong>{{ previewResult.subject }}</strong>
            <pre>{{ previewResult.body }}</pre>
          </article>
          <div class="list compact">
            <article v-for="template in templates" :key="template.id" class="list-item">
              <strong>{{ template.name }}</strong>
              <span>{{ template.subject }}</span>
            </article>
          </div>
        </section>
      </section>

      <section v-else-if="section === 'tasks'" class="stack">
        <form class="panel form-grid" @submit.prevent="saveSendTask">
          <div class="full panel-title">
            <h2>创建发送任务</h2>
            <span class="hint">逐封发送，发送前跳过退订和黑名单。</span>
          </div>
          <label>
            任务名称
            <input v-model="taskForm.name" type="text" placeholder="5 月展会客户跟进" />
          </label>
          <label>
            发信邮箱
            <select v-model="taskForm.senderMailboxId">
              <option value="">请选择已验证邮箱</option>
              <option v-for="mailbox in verifiedMailboxes" :key="mailbox.id" :value="mailbox.id">{{ mailbox.email }}</option>
            </select>
          </label>
          <label>
            邮件模板
            <select v-model="taskForm.templateId">
              <option value="">请选择模板</option>
              <option v-for="template in templates" :key="template.id" :value="template.id">{{ template.name }}</option>
            </select>
          </label>
          <label>
            收件人分组
            <select v-model="taskForm.groupId">
              <option value="">全部收件人</option>
              <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
            </select>
          </label>
          <label>
            定时发送时间
            <input v-model="taskForm.scheduledAt" type="datetime-local" />
          </label>
          <label>
            单封间隔（秒）
            <input v-model.number="taskForm.sendIntervalSeconds" type="number" min="1" />
          </label>
          <label>
            每日上限
            <input v-model.number="taskForm.dailyLimit" type="number" min="1" />
          </label>
          <div class="full actions">
            <button type="submit">创建任务</button>
            <button class="secondary" type="button" @click="loadTasks">刷新任务</button>
          </div>
        </form>

        <section class="panel">
          <div class="panel-title">
            <h2>发送任务列表</h2>
            <span class="hint">失败邮箱可按任务导出。</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>任务</th>
                  <th>状态</th>
                  <th>限速</th>
                  <th>统计</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="task in tasks" :key="task.id">
                  <td>{{ task.name }}</td>
                  <td><span class="badge">{{ task.status }}</span></td>
                  <td>{{ task.sendIntervalSeconds ?? "-" }} 秒 / 日 {{ task.dailyLimit ?? "-" }}</td>
                  <td>总 {{ task.totalCount ?? 0 }}，成 {{ task.successCount ?? 0 }}，败 {{ task.failedCount ?? 0 }}，余 {{ getTaskRemainingCount(task) }}</td>
                  <td class="row-actions">
                    <button class="secondary" type="button" @click="selectTask(task.id)">明细</button>
                    <button class="secondary" type="button" @click="pauseTask(task.id)">暂停</button>
                    <button class="secondary" type="button" @click="resumeTask(task.id)">继续</button>
                    <button class="danger" type="button" @click="stopTask(task.id)">停止</button>
                    <button class="secondary" type="button" @click="downloadFailed(task.id)">导出失败</button>
                  </td>
                </tr>
                <tr v-if="tasks.length === 0">
                  <td colspan="5">暂无发送任务。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title">
            <h2>任务明细日志</h2>
            <span class="hint">{{ selectedTaskId ? `任务 ${selectedTaskId}` : "请选择任务" }}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>收件人</th>
                  <th>状态</th>
                  <th>失败原因</th>
                  <th>SMTP 返回</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in taskItems" :key="item.id">
                  <td>{{ item.recipientEmail }}</td>
                  <td><span class="badge">{{ item.status }}</span></td>
                  <td>{{ item.failureReason || item.errorMessage || "-" }}</td>
                  <td>{{ item.smtpResponse || "-" }}</td>
                </tr>
                <tr v-if="taskItems.length === 0">
                  <td colspan="4">暂无明细。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </section>

      <section v-else-if="section === 'suppressions'" class="grid two">
        <form class="panel" @submit.prevent="addUnsubscribe">
          <h2>退订名单</h2>
          <label>
            邮箱
            <input v-model="unsubscribeForm.email" type="email" placeholder="customer@example.com" />
          </label>
          <label>
            原因
            <input v-model="unsubscribeForm.reason" type="text" placeholder="用户退订" />
          </label>
          <button type="submit">加入退订名单</button>
          <article v-for="entry in unsubscribeList" :key="entry.id" class="list-item">
            <strong>{{ entry.email }}</strong>
            <span>{{ entry.reason || "无原因" }}</span>
          </article>
        </form>

        <form class="panel" @submit.prevent="addBlacklisted">
          <h2>黑名单</h2>
          <label>
            邮箱
            <input v-model="blacklistForm.email" type="email" placeholder="blocked@example.com" />
          </label>
          <label>
            原因
            <input v-model="blacklistForm.reason" type="text" placeholder="无效或投诉邮箱" />
          </label>
          <button type="submit">加入黑名单</button>
          <article v-for="entry in blacklist" :key="entry.id" class="list-item">
            <strong>{{ entry.email }}</strong>
            <span>{{ entry.reason || "无原因" }}</span>
          </article>
        </form>
      </section>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  EmailTemplate,
  Recipient,
  RecipientGroup,
  RecipientImportResult,
  SenderMailbox,
  SenderMailboxInput,
  SendTask,
  SendTaskItem,
  SuppressionEntry,
  TemplatePreviewResult,
  addBlacklistEntry,
  addUnsubscribeEntry,
  createSenderMailbox,
  createSendTask,
  createTemplate,
  exportFailedRecipients,
  getMe,
  importRecipients,
  isUnauthorizedError,
  listBlacklist,
  listRecipientGroups,
  listRecipients,
  listSendTaskItems,
  listSendTasks,
  listSenderMailboxes,
  listTemplates,
  listUnsubscribeList,
  pauseSendTask,
  previewTemplate,
  resumeSendTask,
  stopSendTask,
  testSenderMailbox,
} from "../services/api";
import { PublicUser, clearAccessToken } from "../services/auth";

type Section = "dashboard" | "mailboxes" | "recipients" | "templates" | "tasks" | "suppressions";

const route = useRoute();
const router = useRouter();

const currentUser = ref<PublicUser | null>(null);
const statusMessage = ref("");
const statusError = ref(false);
const mailboxLoading = ref(false);

const mailboxes = ref<SenderMailbox[]>([]);
const recipients = ref<Recipient[]>([]);
const groups = ref<RecipientGroup[]>([]);
const templates = ref<EmailTemplate[]>([]);
const tasks = ref<SendTask[]>([]);
const taskItems = ref<SendTaskItem[]>([]);
const unsubscribeList = ref<SuppressionEntry[]>([]);
const blacklist = ref<SuppressionEntry[]>([]);

const importResult = ref<RecipientImportResult | null>(null);
const selectedTemplateId = ref("");
const selectedTaskId = ref("");
const previewResult = ref<TemplatePreviewResult | null>(null);
const previewVariablesText = ref("name=Anna\ncompany=Example Ltd");

const mailboxForm = ref<SenderMailboxInput>({
  email: "",
  smtpHost: "",
  smtpPort: 465,
  encryption: "SSL",
  smtpUsername: "",
  smtpPassword: "",
  senderName: "",
  replyTo: "",
  dailyLimit: 100,
  sendIntervalSeconds: 60,
  testTo: "",
});

const recipientImport = ref<{ file: File | null; text: string; groupId: string; groupName: string }>({
  file: null,
  text: "",
  groupId: "",
  groupName: "",
});

const templateForm = ref({
  name: "",
  subject: "",
  body: "",
});

const taskForm = ref({
  name: "",
  senderMailboxId: "",
  templateId: "",
  groupId: "",
  scheduledAt: "",
  sendIntervalSeconds: 60,
  dailyLimit: 100,
});

const unsubscribeForm = ref({ email: "", reason: "" });
const blacklistForm = ref({ email: "", reason: "" });

const navItems = [
  { path: "/dashboard", label: "统计概览" },
  { path: "/mailboxes", label: "发信邮箱" },
  { path: "/recipients", label: "收件人" },
  { path: "/templates", label: "邮件模板" },
  { path: "/tasks", label: "发送任务" },
  { path: "/suppressions", label: "退订和黑名单" },
];

const section = computed<Section>(() => {
  if (route.path === "/mailboxes") return "mailboxes";
  if (route.path === "/recipients") return "recipients";
  if (route.path === "/templates") return "templates";
  if (route.path === "/tasks") return "tasks";
  if (route.path === "/suppressions") return "suppressions";
  return "dashboard";
});

const pageTitle = computed(() => String(route.meta.title ?? "统计概览"));
const pageDescription = computed(() => String(route.meta.description ?? "查看系统状态。"));
const currentUserLabel = computed(() => currentUser.value?.email ?? "未加载用户");
const verifiedMailboxes = computed(() => mailboxes.value.filter((mailbox) => mailbox.status === "verified"));

const metrics = computed(() => [
  { label: "发信邮箱", value: mailboxes.value.length },
  { label: "收件人", value: recipients.value.length },
  { label: "模板", value: templates.value.length },
  { label: "发送任务", value: tasks.value.length },
  { label: "失败邮件", value: tasks.value.reduce((sum, task) => sum + (task.failedCount ?? 0), 0) },
  { label: "退订/黑名单", value: unsubscribeList.value.length + blacklist.value.length },
]);

function getRecipientGroupName(recipient: Recipient) {
  return recipient.group?.name || recipient.groupName || recipient.groupId || "-";
}

function getTaskRemainingCount(task: SendTask) {
  const finishedCount =
    (task.successCount ?? 0) + (task.failedCount ?? 0) + (task.skippedCount ?? 0) + (task.canceledCount ?? 0);
  return Math.max((task.totalCount ?? 0) - finishedCount, 0);
}

function setStatus(message: string, isError = false) {
  statusMessage.value = message;
  statusError.value = isError;
}

function parseVariables(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .reduce<Record<string, string>>((result, line) => {
      const index = line.indexOf("=");
      if (index > -1) {
        result[line.slice(0, index).trim()] = line.slice(index + 1).trim();
      }
      return result;
    }, {});
}

function pickRecipientFile(event: Event) {
  const input = event.target as HTMLInputElement;
  recipientImport.value.file = input.files?.[0] ?? null;
}

async function runAction(action: () => Promise<void>, fallback: string) {
  statusMessage.value = "";
  statusError.value = false;
  try {
    await action();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      clearAccessToken();
      await router.push("/login");
      return;
    }
    setStatus(error instanceof Error ? error.message : fallback, true);
  }
}

async function loadCurrentUser() {
  try {
    currentUser.value = await getMe();
  } catch (error) {
    clearAccessToken();
    await router.push("/login");
  }
}

async function loadMailboxes() {
  mailboxes.value = await listSenderMailboxes();
}

async function loadRecipients() {
  const [recipientData, groupData] = await Promise.all([listRecipients(), listRecipientGroups()]);
  recipients.value = recipientData;
  groups.value = groupData;
}

async function loadTemplates() {
  templates.value = await listTemplates();
  if (!selectedTemplateId.value && templates.value[0]) selectedTemplateId.value = templates.value[0].id;
}

async function loadTasks() {
  tasks.value = await listSendTasks();
}

async function loadSuppressions() {
  const [unsubscribeData, blacklistData] = await Promise.all([listUnsubscribeList(), listBlacklist()]);
  unsubscribeList.value = unsubscribeData;
  blacklist.value = blacklistData;
}

async function loadAll() {
  await runAction(async () => {
    await Promise.allSettled([loadMailboxes(), loadRecipients(), loadTemplates(), loadTasks(), loadSuppressions()]);
  }, "刷新失败");
}

async function testMailbox() {
  mailboxLoading.value = true;
  await runAction(async () => {
    const result = await testSenderMailbox(mailboxForm.value);
    setStatus(result.message || (result.verified ? "测试成功" : "测试失败"), !result.verified);
  }, "测试失败");
  mailboxLoading.value = false;
}

async function saveMailbox() {
  mailboxLoading.value = true;
  await runAction(async () => {
    await createSenderMailbox(mailboxForm.value);
    mailboxForm.value.smtpPassword = "";
    await loadMailboxes();
    setStatus("发信邮箱已保存，授权码输入框已清空。");
  }, "保存失败");
  mailboxLoading.value = false;
}

async function submitRecipientImport() {
  await runAction(async () => {
    importResult.value = await importRecipients({
      file: recipientImport.value.file,
      text: recipientImport.value.text,
      groupId: recipientImport.value.groupId || undefined,
      groupName: recipientImport.value.groupName || undefined,
    });
    recipientImport.value.text = "";
    recipientImport.value.file = null;
    await loadRecipients();
    setStatus("收件人导入完成。");
  }, "导入失败");
}

async function saveTemplate() {
  await runAction(async () => {
    await createTemplate(templateForm.value);
    templateForm.value = { name: "", subject: "", body: "" };
    await loadTemplates();
    setStatus("模板已保存。");
  }, "保存模板失败");
}

async function runTemplatePreview() {
  if (!selectedTemplateId.value) {
    setStatus("请先选择模板。", true);
    return;
  }

  await runAction(async () => {
    previewResult.value = await previewTemplate(selectedTemplateId.value, parseVariables(previewVariablesText.value));
    setStatus("预览已生成。");
  }, "模板预览失败");
}

async function saveSendTask() {
  await runAction(async () => {
    await createSendTask({
      name: taskForm.value.name,
      senderMailboxId: taskForm.value.senderMailboxId,
      templateId: taskForm.value.templateId,
      groupId: taskForm.value.groupId || undefined,
      scheduledAt: taskForm.value.scheduledAt || undefined,
      sendIntervalSeconds: taskForm.value.sendIntervalSeconds,
      dailyLimit: taskForm.value.dailyLimit,
    });
    taskForm.value.name = "";
    await loadTasks();
    setStatus("发送任务已创建。");
  }, "创建任务失败");
}

async function selectTask(taskId: string) {
  selectedTaskId.value = taskId;
  await runAction(async () => {
    taskItems.value = await listSendTaskItems(taskId);
    setStatus("任务明细已加载。");
  }, "加载任务明细失败");
}

async function pauseTask(taskId: string) {
  await runAction(async () => {
    await pauseSendTask(taskId);
    await loadTasks();
    setStatus("任务已暂停。");
  }, "暂停任务失败");
}

async function resumeTask(taskId: string) {
  await runAction(async () => {
    await resumeSendTask(taskId);
    await loadTasks();
    setStatus("任务已继续。");
  }, "继续任务失败");
}

async function stopTask(taskId: string) {
  await runAction(async () => {
    await stopSendTask(taskId);
    await loadTasks();
    setStatus("任务已停止。");
  }, "停止任务失败");
}

async function downloadFailed(taskId: string) {
  await runAction(async () => {
    const blob = await exportFailedRecipients(taskId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `failed-recipients-${taskId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("失败邮箱已导出。");
  }, "导出失败邮箱失败");
}

async function addUnsubscribe() {
  await runAction(async () => {
    await addUnsubscribeEntry({ email: unsubscribeForm.value.email, reason: unsubscribeForm.value.reason || undefined });
    unsubscribeForm.value = { email: "", reason: "" };
    await loadSuppressions();
    setStatus("已加入退订名单。");
  }, "加入退订名单失败");
}

async function addBlacklisted() {
  await runAction(async () => {
    await addBlacklistEntry({ email: blacklistForm.value.email, reason: blacklistForm.value.reason || undefined });
    blacklistForm.value = { email: "", reason: "" };
    await loadSuppressions();
    setStatus("已加入黑名单。");
  }, "加入黑名单失败");
}

async function logout() {
  clearAccessToken();
  await router.push("/login");
}

onMounted(() => {
  void loadCurrentUser();
  void loadAll();
});

watch(
  () => route.path,
  () => {
    statusMessage.value = "";
    if (section.value === "tasks") void Promise.all([loadMailboxes(), loadTemplates(), loadRecipients(), loadTasks()]);
    if (section.value === "templates") void loadTemplates();
    if (section.value === "recipients") void loadRecipients();
    if (section.value === "mailboxes") void loadMailboxes();
    if (section.value === "suppressions") void loadSuppressions();
  },
);
</script>

<style scoped>
.shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  background: #f6f7f9;
  color: #1f2937;
  font-family: Arial, "Microsoft YaHei", sans-serif;
}

.sidebar {
  border-right: 1px solid #d9dde3;
  background: #ffffff;
  padding: 20px;
}

.sidebar strong {
  display: block;
  line-height: 1.4;
}

.sidebar nav {
  display: grid;
  gap: 6px;
  margin-top: 24px;
}

.sidebar a {
  display: block;
  border-radius: 6px;
  color: #374151;
  padding: 9px 10px;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.sidebar a.active,
.sidebar a:hover {
  background: #e8edf3;
  color: #111827;
}

.content {
  min-width: 0;
  padding: 28px;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 20px;
}

.header h1,
.panel h2 {
  margin: 0 0 8px;
}

.header p {
  margin: 0;
  color: #5b6472;
  line-height: 1.6;
}

.account {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #5b6472;
  font-size: 14px;
  white-space: nowrap;
}

.link-button {
  height: auto;
  border: 0;
  background: transparent;
  color: #374151;
  padding: 0;
  cursor: pointer;
  font: inherit;
}

.notice {
  border-radius: 6px;
  background: #eef6ff;
  color: #1f4f82;
  margin-bottom: 16px;
  padding: 10px 12px;
}

.notice.error {
  background: #fff1f1;
  color: #9f1d1d;
}

.stack {
  display: grid;
  gap: 16px;
}

.grid {
  display: grid;
  gap: 16px;
}

.grid.two {
  grid-template-columns: minmax(300px, 520px) minmax(0, 1fr);
  align-items: start;
}

.panel {
  min-width: 0;
  border: 1px solid #d9dde3;
  border-radius: 8px;
  background: #ffffff;
  padding: 18px;
}

.panel-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.hint {
  color: #64748b;
  font-size: 13px;
  line-height: 1.5;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(6, minmax(120px, 1fr));
  gap: 12px;
}

.metric {
  border: 1px solid #d9dde3;
  border-radius: 8px;
  background: #ffffff;
  padding: 14px;
}

.metric span {
  display: block;
  color: #64748b;
  font-size: 13px;
}

.metric strong {
  display: block;
  margin-top: 8px;
  font-size: 24px;
}

.rule-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.rule-grid p,
.result span {
  border-radius: 6px;
  background: #f3f5f8;
  margin: 0;
  padding: 10px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.full {
  grid-column: 1 / -1;
}

label {
  display: grid;
  gap: 6px;
  margin-bottom: 14px;
  color: #374151;
  font-size: 14px;
}

.form-grid label {
  margin-bottom: 0;
}

input,
select,
textarea {
  width: 100%;
  min-width: 0;
  border: 1px solid #cfd5dd;
  border-radius: 6px;
  padding: 8px 10px;
  color: #1f2937;
  font: inherit;
  box-sizing: border-box;
}

textarea {
  resize: vertical;
  line-height: 1.5;
}

button {
  min-height: 36px;
  border: 0;
  border-radius: 6px;
  background: #1f2937;
  color: #ffffff;
  padding: 7px 12px;
  font: inherit;
  cursor: pointer;
}

button:disabled {
  cursor: wait;
  opacity: 0.65;
}

button.secondary {
  border: 1px solid #cfd5dd;
  background: #ffffff;
  color: #1f2937;
}

button.danger {
  background: #9f1d1d;
}

.actions,
.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.result {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  color: #334155;
  font-size: 13px;
}

.list-item {
  display: grid;
  gap: 5px;
  border-top: 1px solid #eef1f5;
  padding: 12px 0;
}

.list-item strong,
td,
th {
  overflow-wrap: anywhere;
}

.list-item span,
.list-item small,
.empty {
  color: #5b6472;
}

.compact {
  margin-top: 16px;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  font-size: 14px;
}

th,
td {
  border-top: 1px solid #eef1f5;
  padding: 10px;
  text-align: left;
  vertical-align: top;
}

th {
  color: #475569;
  font-weight: 600;
}

.badge {
  display: inline-flex;
  align-items: center;
  min-height: 22px;
  border-radius: 999px;
  background: #e8edf3;
  color: #1f2937;
  padding: 2px 8px;
  font-size: 12px;
}

.preview {
  border: 1px solid #d9dde3;
  border-radius: 8px;
  margin-top: 12px;
  padding: 12px;
}

.preview pre {
  margin: 10px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: inherit;
  line-height: 1.6;
}

@media (max-width: 960px) {
  .shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    border-right: 0;
    border-bottom: 1px solid #d9dde3;
  }

  .sidebar nav {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .content {
    padding: 18px;
  }

  .header {
    display: grid;
  }

  .account {
    justify-content: space-between;
    white-space: normal;
  }

  .grid.two,
  .form-grid,
  .metrics,
  .rule-grid {
    grid-template-columns: 1fr;
  }

  .full {
    grid-column: auto;
  }
}
</style>
