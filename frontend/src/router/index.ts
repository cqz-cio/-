import { createRouter, createWebHistory } from "vue-router";
import DashboardView from "../views/DashboardView.vue";
import LoginView from "../views/LoginView.vue";
import { isAuthenticated } from "../services/auth";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/dashboard" },
    { path: "/login", component: LoginView },
    {
      path: "/dashboard",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "统计概览",
        description: "查看发送任务、邮箱配置、收件人和合规名单的当前状态。",
      },
    },
    {
      path: "/mailboxes",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "发信邮箱",
        description: "绑定 SMTP 发信邮箱，测试连接和测试邮件，配置每日上限与单封间隔。",
      },
    },
    {
      path: "/recipients",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "收件人",
        description: "导入、校验、去重并按分组管理收件人。",
      },
    },
    {
      path: "/templates",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "邮件模板",
        description: "创建邮件模板，使用变量预览发送前内容。",
      },
    },
    {
      path: "/tasks",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "发送任务",
        description: "创建定时限速任务，查看明细日志并控制暂停、继续、停止。",
      },
    },
    {
      path: "/suppressions",
      component: DashboardView,
      meta: {
        requiresAuth: true,
        title: "退订和黑名单",
        description: "维护退订名单与黑名单，后续发送任务会自动跳过这些邮箱。",
      },
    },
  ],
});

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !isAuthenticated()) {
    return "/login";
  }

  if (to.path === "/login" && isAuthenticated()) {
    return "/dashboard";
  }
});
