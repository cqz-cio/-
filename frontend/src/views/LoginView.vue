<template>
  <main class="page">
    <section class="panel" @submit.prevent>
      <h1>{{ mode === "login" ? "登录" : "创建账号" }}</h1>
      <p>外贸营销邮件批量发送后台</p>
      <form @submit.prevent="submit">
        <label v-if="mode === 'register'">
          姓名
          <input v-model="name" type="text" placeholder="例如 TrendzGreen" autocomplete="name" />
        </label>
        <label>
          邮箱
          <input v-model="email" type="email" placeholder="user@example.com" autocomplete="email" />
        </label>
        <label>
          密码
          <input v-model="password" type="password" placeholder="至少 8 位" autocomplete="current-password" />
        </label>
        <p v-if="message" class="message" :class="{ error: hasError }">{{ message }}</p>
        <button class="button" type="submit" :disabled="loading">
          {{ loading ? "处理中..." : mode === "login" ? "登录后台" : "创建并进入" }}
        </button>
      </form>
      <button class="switch" type="button" @click="toggleMode">
        {{ mode === "login" ? "没有账号？创建一个" : "已有账号？去登录" }}
      </button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { login, register } from "../services/api";
import { setAccessToken } from "../services/auth";

const router = useRouter();

const mode = ref<"login" | "register">("login");
const email = ref("");
const password = ref("");
const name = ref("");
const loading = ref(false);
const message = ref("");
const hasError = ref(false);

function toggleMode() {
  mode.value = mode.value === "login" ? "register" : "login";
  message.value = "";
  hasError.value = false;
}

async function submit() {
  loading.value = true;
  message.value = "";
  hasError.value = false;

  try {
    const result =
      mode.value === "login"
        ? await login({ email: email.value, password: password.value })
        : await register({ email: email.value, password: password.value, name: name.value || undefined });

    setAccessToken(result.accessToken);
    await router.push("/dashboard");
  } catch (error) {
    hasError.value = true;
    message.value = error instanceof Error ? error.message : "请求失败";
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f6f7f9;
  color: #1f2937;
  font-family: Arial, "Microsoft YaHei", sans-serif;
}

.panel {
  width: min(420px, calc(100vw - 32px));
  border: 1px solid #d9dde3;
  border-radius: 8px;
  background: #ffffff;
  padding: 24px;
}

.panel h1 {
  margin: 0 0 8px;
}

.panel p {
  margin: 0 0 24px;
  color: #5b6472;
}

form {
  display: grid;
}

label {
  display: grid;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 14px;
}

input {
  height: 38px;
  min-width: 0;
  border: 1px solid #cfd5dd;
  border-radius: 6px;
  padding: 0 10px;
  font: inherit;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 40px;
  border: 0;
  border-radius: 6px;
  background: #1f2937;
  color: #ffffff;
  text-decoration: none;
  cursor: pointer;
  font: inherit;
}

.button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.switch {
  width: 100%;
  border: 0;
  background: transparent;
  color: #374151;
  cursor: pointer;
  font: inherit;
  margin-top: 14px;
}

.message {
  border-radius: 6px;
  background: #eef6ff;
  color: #1f4f82;
  font-size: 14px;
  margin: 0 0 14px;
  padding: 9px 10px;
}

.message.error {
  background: #fff1f1;
  color: #9f1d1d;
}
</style>
