# API 接口设计

## 1. 设计原则

接口设计必须满足：

- 所有业务接口需要鉴权
- 所有业务数据按当前用户隔离
- 接口错误信息要可读
- SMTP 授权码不得在响应中返回
- 批量发送不得在 HTTP 请求中同步执行
- 发送任务创建后由 Worker 异步处理

默认前缀：

```text
/api
```

默认响应格式：

```json
{
  "success": true,
  "data": {},
  "message": "ok"
}
```

错误响应格式：

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "参数校验失败",
    "details": []
  }
}
```

## 2. 通用错误码

```text
VALIDATION_ERROR          参数校验失败
UNAUTHORIZED              未登录或登录已过期
FORBIDDEN                 无权限访问
NOT_FOUND                 资源不存在
CONFLICT                  数据冲突
SMTP_TEST_FAILED          SMTP 测试失败
MAILBOX_NOT_VERIFIED      发信邮箱未验证
TASK_STATUS_INVALID       任务状态不允许该操作
RATE_LIMITED              请求过于频繁
INTERNAL_ERROR            服务内部错误
```

## 3. 鉴权接口

### 3.1 注册

```text
POST /api/auth/register
```

请求：

```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "User"
}
```

响应：

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "User"
  }
}
```

### 3.2 登录

```text
POST /api/auth/login
```

请求：

```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

响应：

```json
{
  "success": true,
  "data": {
    "accessToken": "jwt",
    "refreshToken": "jwt",
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "name": "User"
    }
  }
}
```

### 3.3 当前用户

```text
GET /api/me
```

响应：

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "User"
  }
}
```

## 4. 发信邮箱接口

### 4.1 测试 SMTP 配置，不保存

```text
POST /api/sender-mailboxes/test
```

请求：

```json
{
  "email": "marketing@vip.example.com",
  "smtpHost": "smtp.exmail.qq.com",
  "smtpPort": 465,
  "encryption": "SSL",
  "smtpUsername": "marketing@vip.example.com",
  "smtpPassword": "授权码",
  "senderName": "Marketing",
  "replyTo": "sales@example.com",
  "testTo": "test@example.com"
}
```

成功响应：

```json
{
  "success": true,
  "data": {
    "verified": true,
    "message": "SMTP 测试成功，测试邮件已发送"
  }
}
```

失败响应：

```json
{
  "success": false,
  "error": {
    "code": "SMTP_TEST_FAILED",
    "message": "授权失败，请检查邮箱账号或授权码"
  }
}
```

### 4.2 新增发信邮箱

```text
POST /api/sender-mailboxes
```

请求：

```json
{
  "email": "marketing@vip.example.com",
  "smtpHost": "smtp.exmail.qq.com",
  "smtpPort": 465,
  "encryption": "SSL",
  "smtpUsername": "marketing@vip.example.com",
  "smtpPassword": "授权码",
  "senderName": "Marketing",
  "replyTo": "sales@example.com",
  "dailyLimit": 100,
  "sendIntervalSeconds": 60,
  "testTo": "test@example.com"
}
```

要求：

- 创建前必须执行 SMTP 测试
- 测试成功后保存
- `smtpPassword` 加密保存

响应：

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "marketing@vip.example.com",
    "smtpHost": "smtp.exmail.qq.com",
    "smtpPort": 465,
    "encryption": "SSL",
    "smtpUsername": "marketing@vip.example.com",
    "senderName": "Marketing",
    "replyTo": "sales@example.com",
    "dailyLimit": 100,
    "sendIntervalSeconds": 60,
    "status": "verified"
  }
}
```

注意：响应中不得返回 `smtpPassword` 或密文。

### 4.3 发信邮箱列表

```text
GET /api/sender-mailboxes
```

响应：

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "email": "marketing@vip.example.com",
      "smtpHost": "smtp.exmail.qq.com",
      "smtpPort": 465,
      "encryption": "SSL",
      "senderName": "Marketing",
      "replyTo": "sales@example.com",
      "dailyLimit": 100,
      "sendIntervalSeconds": 60,
      "status": "verified",
      "lastTestAt": "2026-05-28T09:00:00Z"
    }
  ]
}
```

### 4.4 重新测试已保存邮箱

```text
POST /api/sender-mailboxes/:id/test
```

请求：

```json
{
  "testTo": "test@example.com"
}
```

响应：

```json
{
  "success": true,
  "data": {
    "verified": true,
    "message": "测试邮件已发送"
  }
}
```

### 4.5 停用邮箱

```text
PATCH /api/sender-mailboxes/:id/disable
```

### 4.6 删除邮箱

```text
DELETE /api/sender-mailboxes/:id
```

删除时要求：

- 检查是否有未完成任务正在使用
- 清理敏感信息

## 5. 收件人接口

### 5.1 导入收件人

```text
POST /api/recipients/import
Content-Type: multipart/form-data
```

字段：

```text
file
groupName，可选
groupId，可选
```

响应：

```json
{
  "success": true,
  "data": {
    "totalCount": 300,
    "successCount": 280,
    "failedCount": 20,
    "errors": [
      {
        "row": 12,
        "email": "bad-email",
        "reason": "邮箱格式错误"
      }
    ]
  }
}
```

### 5.2 收件人列表

```text
GET /api/recipients?groupId=uuid&keyword=abc&page=1&pageSize=20
```

响应：

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "email": "john@example.com",
        "name": "John",
        "company": "ABC Trading",
        "country": "USA",
        "groupId": "uuid",
        "remark": ""
      }
    ],
    "total": 1
  }
}
```

### 5.3 删除收件人

```text
DELETE /api/recipients/:id
```

### 5.4 分组列表

```text
GET /api/recipient-groups
```

### 5.5 新建分组

```text
POST /api/recipient-groups
```

请求：

```json
{
  "name": "美国客户"
}
```

## 6. 邮件模板接口

### 6.1 创建模板

```text
POST /api/email-templates
```

请求：

```json
{
  "name": "新品介绍",
  "subject": "Hello {{客户名}}",
  "body": "<p>Hi {{客户名}}, we are TrendzGreen.</p>",
  "bodyType": "html"
}
```

响应：

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "新品介绍",
    "subject": "Hello {{客户名}}",
    "bodyType": "html"
  }
}
```

### 6.2 模板列表

```text
GET /api/email-templates
```

### 6.3 模板详情

```text
GET /api/email-templates/:id
```

### 6.4 更新模板

```text
PUT /api/email-templates/:id
```

### 6.5 删除模板

```text
DELETE /api/email-templates/:id
```

### 6.6 模板预览

```text
POST /api/email-templates/:id/preview
```

请求：

```json
{
  "recipientId": "uuid"
}
```

响应：

```json
{
  "success": true,
  "data": {
    "subject": "Hello John",
    "body": "<p>Hi John, we are TrendzGreen.</p>"
  }
}
```

## 7. 发送任务接口

### 7.1 创建发送任务

```text
POST /api/send-tasks
```

请求：

```json
{
  "name": "5月美国客户开发邮件",
  "senderMailboxId": "uuid",
  "templateId": "uuid",
  "recipientGroupId": "uuid",
  "scheduledAt": "2026-05-28T10:00:00Z",
  "dailyLimit": 100,
  "sendIntervalSeconds": 60
}
```

响应：

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "5月美国客户开发邮件",
    "status": "pending",
    "totalCount": 300,
    "scheduledAt": "2026-05-28T10:00:00Z"
  }
}
```

要求：

- 发信邮箱必须 verified
- 模板必须属于当前用户
- 收件人范围不能为空
- 创建任务时生成 `send_task_items`
- 不在该接口中直接发送邮件

### 7.2 任务列表

```text
GET /api/send-tasks?page=1&pageSize=20&status=running
```

响应：

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "name": "5月美国客户开发邮件",
        "status": "running",
        "totalCount": 300,
        "successCount": 80,
        "failedCount": 3,
        "skippedCount": 2,
        "scheduledAt": "2026-05-28T10:00:00Z"
      }
    ],
    "total": 1
  }
}
```

### 7.3 任务详情

```text
GET /api/send-tasks/:id
```

### 7.4 暂停任务

```text
POST /api/send-tasks/:id/pause
```

要求：

- 只允许 `pending` 或 `running` 暂停

### 7.5 继续任务

```text
POST /api/send-tasks/:id/resume
```

要求：

- 只允许 `paused` 继续
- 发信邮箱仍然必须可用

### 7.6 停止任务

```text
POST /api/send-tasks/:id/stop
```

要求：

- 停止后不可继续
- 未发送明细改为 `canceled`

### 7.7 任务统计

```text
GET /api/send-tasks/:id/stats
```

响应：

```json
{
  "success": true,
  "data": {
    "totalCount": 300,
    "successCount": 80,
    "failedCount": 3,
    "skippedCount": 2,
    "canceledCount": 0,
    "pendingCount": 215,
    "todaySuccessCount": 80
  }
}
```

### 7.8 任务明细

```text
GET /api/send-tasks/:id/items?status=failed&page=1&pageSize=20
```

响应：

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "recipientEmail": "john@example.com",
        "recipientName": "John",
        "status": "failed",
        "failureReason": "收件人邮箱被拒收",
        "sentAt": null,
        "failedAt": "2026-05-28T10:05:00Z"
      }
    ],
    "total": 1
  }
}
```

### 7.9 导出失败邮箱

```text
GET /api/send-tasks/:id/export-failed
```

响应：

```text
CSV file
```

字段：

```text
email,name,company,country,failure_reason,failed_at
```

## 8. 退订接口

### 8.1 退订链接

```text
GET /unsubscribe/:token
```

行为：

- 校验 token
- 解析用户和邮箱
- 写入 `unsubscribe_list`
- 返回简单退订成功页面

### 8.2 退订名单

```text
GET /api/unsubscribe-list?page=1&pageSize=20
```

## 9. 黑名单接口

### 9.1 新增黑名单

```text
POST /api/blacklist
```

请求：

```json
{
  "email": "bad@example.com",
  "reason": "客户要求不再联系"
}
```

### 9.2 黑名单列表

```text
GET /api/blacklist?page=1&pageSize=20
```

### 9.3 删除黑名单

```text
DELETE /api/blacklist/:id
```

## 10. 操作日志接口，可选

### 10.1 查询操作日志

```text
GET /api/operation-logs?page=1&pageSize=20
```

第一版前端可以暂不展示，但后端建议记录。

## 11. SMTP 错误提示规范

后端需要把常见 SMTP 错误转换为用户能看懂的提示。

```text
认证失败：
邮箱账号或授权码错误，请确认已开启 SMTP 服务并使用授权码

连接超时：
SMTP 服务器连接超时，请检查服务器地址和端口

TLS 错误：
TLS/SSL 握手失败，请检查加密方式和端口是否匹配

收件人被拒：
收件人邮箱被服务商拒收，请检查邮箱是否有效

频率限制：
邮箱服务商限制发送频率，请降低发送速度或稍后再试

额度限制：
邮箱服务商发送额度已达上限，请明天再试或更换发信邮箱
```

## 12. 权限校验规范

所有详情、更新、删除接口都必须按当前用户校验。

例如：

```text
GET /api/send-tasks/:id
```

必须查询：

```text
id = :id AND user_id = currentUser.id
```

不得只按 ID 查询。

## 13. 分页规范

列表接口统一支持：

```text
page
pageSize
keyword，可选
status，可选
```

响应：

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 20
}
```

## 14. 时间格式

接口统一使用 ISO 8601 字符串。

建议后端内部使用 UTC，前端按用户本地时区展示。

## 15. 第一版接口验收

第一版接口必须支持完整跑通：

```text
注册/登录
  ↓
新增发信邮箱并测试 SMTP
  ↓
导入收件人
  ↓
创建模板并预览
  ↓
创建发送任务
  ↓
暂停、继续、停止任务
  ↓
查看任务统计
  ↓
查看发送明细
  ↓
导出失败邮箱
  ↓
管理退订和黑名单
```
