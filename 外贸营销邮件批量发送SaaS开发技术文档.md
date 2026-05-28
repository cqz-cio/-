# 外贸营销邮件批量发送 SaaS 开发技术文档

## 1. 项目定位

本项目目标是开发一个轻量级外贸营销邮件批量发送 SaaS，用于替代孚盟 MX 中的部分邮件群发、定时发送、发送结果统计功能。

本系统第一版不做完整 CRM，不替代孚盟 MX 的客户管理、询盘管理、订单管理、业务员跟进、公海客户、复杂权限流程等完整业务能力。

第一版核心流程：

```text
绑定发信邮箱 -> 导入收件人 -> 编辑邮件模板 -> 创建发送任务 -> 定时限速发送 -> 查看成功失败
```

## 2. 第一版目标

第一版目标是实现一个稳定、可控、安全的批量发信 MVP。

必须满足：

- 用户可以登录系统
- 用户可以绑定自己的企业邮箱或域名邮箱
- 系统可以测试 SMTP 连接并发送测试邮件
- 用户可以导入 100-1000 个收件人
- 系统可以识别错误邮箱和重复邮箱
- 用户可以创建邮件模板
- 邮件标题和正文支持变量替换
- 用户可以创建立即发送或定时发送任务
- 系统可以按间隔逐封发送
- 系统可以按每日上限限速
- 用户可以暂停、继续、停止任务
- 每封邮件都有独立发送记录
- 失败邮件可以查看原因
- 失败邮箱可以导出
- 服务重启后任务状态不能丢失

建议第一版就加入：

- 基础退订名单
- 基础黑名单
- 后续任务自动跳过退订或黑名单邮箱

## 3. 推荐技术架构

### 3.1 架构组成

推荐使用前后端分离架构：

```text
前端后台
  ↓
后端 API 服务
  ↓
数据库
  ↓
Redis 任务队列
  ↓
邮件发送 Worker
  ↓
客户 SMTP 邮箱服务
```

API 服务负责：

- 用户登录
- 邮箱绑定
- 收件人导入
- 模板管理
- 任务创建
- 日志查询
- 统计导出

Worker 服务负责：

- 扫描待发送任务
- 按限速规则取待发送邮件
- 调用 SMTP 发送
- 记录成功或失败
- 处理重试、暂停、停止、每日上限

API 服务和 Worker 服务建议分开部署，避免批量发信阻塞正常后台接口。

### 3.2 推荐技术选型

可选方案一：Node.js 技术栈

- 前端：Vue 3 或 React
- 后端：NestJS 或 Express
- 队列：Redis + BullMQ
- 数据库：PostgreSQL 或 MySQL
- SMTP：nodemailer
- 文件解析：csv-parse、xlsx
- 鉴权：JWT + Refresh Token

可选方案二：Python 技术栈

- 前端：Vue 3 或 React
- 后端：FastAPI
- 队列：Redis + Celery
- 数据库：PostgreSQL 或 MySQL
- SMTP：aiosmtplib 或 smtplib
- 文件解析：pandas、openpyxl
- 鉴权：JWT + Refresh Token

如果追求快速开发和邮件生态方便，第一版推荐：

```text
Vue 3 + Node.js/NestJS + PostgreSQL + Redis + BullMQ + nodemailer
```

## 4. 功能模块设计

### 4.1 用户账号模块

功能：

- 用户注册
- 用户登录
- 用户退出
- 修改密码
- 找回密码，第一版可选
- 用户资料
- 基础权限控制

安全要求：

- 密码必须哈希存储，不能明文保存
- 登录接口需要限制频率，防止暴力破解
- 后台接口必须校验身份
- 不同用户之间数据必须隔离
- 重要操作需要记录操作日志

### 4.2 发信邮箱绑定模块

邮箱绑定不是帮客户创建邮箱，而是验证用户提供的 SMTP 凭证是否可以代表该邮箱发信。

第一版只做发信能力时，只需要 SMTP。  
如果后续要像孚盟 MX 一样同步收件箱、已发送邮件，则还需要 IMAP 或 POP3。

#### 4.2.1 用户需要填写的字段

只发邮件时：

- 邮箱地址
- SMTP 服务器
- SMTP 端口
- 加密方式：SSL、TLS、STARTTLS、无
- SMTP 账号
- SMTP 授权码或应用专用密码
- 发件人名称
- 回复邮箱
- 每日发送上限
- 单封发送间隔

如果需要收发同步，额外增加：

- IMAP 服务器
- IMAP 端口
- IMAP 加密方式
- IMAP 账号
- IMAP 授权码

#### 4.2.2 绑定流程

推荐流程：

```text
用户填写邮箱配置
  ↓
后端校验字段
  ↓
使用 SMTP 参数尝试连接和登录
  ↓
发送一封测试邮件
  ↓
测试成功后加密保存授权码
  ↓
邮箱状态设为已验证
```

如果测试失败，邮箱不能作为可用发信邮箱。

邮箱状态建议：

```text
unverified 未验证
verified 已验证
failed 测试失败
disabled 已停用
```

#### 4.2.3 SMTP 连接测试

测试时需要做两件事：

1. 使用 SMTP 配置执行连接和认证测试
2. 发送一封测试邮件到用户指定测试邮箱

Node.js 示例：

```js
import nodemailer from "nodemailer";

async function testSmtp(config) {
  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.encryption === "SSL",
    auth: {
      user: config.smtpUsername,
      pass: config.smtpPassword,
    },
  });

  await transporter.verify();

  await transporter.sendMail({
    from: `"${config.senderName}" <${config.email}>`,
    to: config.testTo,
    replyTo: config.replyTo,
    subject: "SMTP 测试邮件",
    text: "这是一封测试邮件。如果你收到，说明邮箱绑定成功。",
  });
}
```

端口建议：

```text
465：通常使用 SSL，secure = true
587：通常使用 STARTTLS，secure = false
25：一般不建议开放给普通用户使用
```

#### 4.2.4 常见服务商配置

前端可以提供快捷选择，自动填入 SMTP 地址、端口和加密方式。

```text
腾讯企业邮箱：
SMTP：smtp.exmail.qq.com
端口：465
加密：SSL

阿里企业邮箱：
SMTP：smtp.qiye.aliyun.com 或 smtp.mxhichina.com
端口：465
加密：SSL

Gmail：
SMTP：smtp.gmail.com
端口：465 或 587
加密：SSL 或 STARTTLS

Outlook / Microsoft 365：
SMTP：smtp.office365.com
端口：587
加密：STARTTLS
```

必须保留自定义配置，因为企业邮箱差异较大。

#### 4.2.5 授权码安全

SMTP 授权码、应用专用密码属于敏感信息，必须加密保存。

要求：

- 数据库不能明文保存授权码
- 使用服务端密钥进行 AES 等对称加密
- 加密密钥放在环境变量或密钥管理系统
- 前端编辑时不回显完整授权码
- 日志中不能打印授权码
- 删除邮箱时清理敏感数据

前端显示方式：

```text
************
```

用户需要修改时，必须重新输入完整授权码。

### 4.3 收件人管理模块

功能：

- CSV/Excel 导入
- 邮箱格式校验
- 重复邮箱去重
- 分组管理
- 收件人列表查询
- 删除收件人
- 导入失败原因提示

建议字段：

- email
- name
- company
- country
- group
- remark

导入时需要处理：

- 邮箱为空
- 邮箱格式错误
- 重复邮箱
- 同一用户下重复导入
- 表头不匹配
- 文件过大

第一版不要做复杂客户系统，收件人只作为邮件发送对象。

### 4.4 邮件模板模块

功能：

- 创建模板
- 编辑模板名称
- 编辑邮件标题
- 编辑邮件正文
- 支持 HTML 或富文本
- 支持变量替换
- 支持发送前预览
- 支持保存多个模板

支持变量：

```text
{{客户名}}
{{公司名}}
{{国家}}
```

示例模板：

```text
Hi {{客户名}},

We are TrendzGreen. We would like to introduce our products to {{公司名}}.
```

变量处理要求：

- 标题和正文都支持变量
- 变量不存在时使用空字符串或默认值
- 发送前必须支持单个收件人预览
- HTML 内容需要安全过滤
- 模板保存前校验标题和正文不能为空

### 4.5 发送任务模块

发送任务是系统核心。

功能：

- 创建批量发送任务
- 选择发信邮箱
- 选择收件人分组或收件人范围
- 选择邮件模板
- 设置发送开始时间
- 设置每日发送上限
- 设置单封发送间隔
- 支持立即发送
- 支持定时发送
- 支持暂停任务
- 支持继续任务
- 支持停止任务

任务状态：

```text
draft 草稿
pending 等待发送
running 发送中
paused 已暂停
stopped 已停止
completed 已完成
failed 失败
```

单封邮件状态：

```text
pending 等待发送
sending 发送中
success 发送成功
failed 发送失败
skipped 已跳过
canceled 已取消
```

发送逻辑：

```text
到达计划时间后开始发送
  ↓
按任务配置逐封发送
  ↓
每次发送前检查任务状态
  ↓
检查每日发送上限
  ↓
检查退订和黑名单
  ↓
渲染变量
  ↓
SMTP 发送
  ↓
记录成功或失败日志
  ↓
继续下一封或等待下一次调度
```

关键规则：

- 不能一次性循环发送 300 封
- 必须使用队列或定时任务
- 每封邮件都要单独记录日志
- 服务重启后任务要能恢复
- 已停止任务不能继续发送
- 达到每日上限后自动等待到下一天
- 每次发送前要检查任务是否被暂停或停止

### 4.6 发送日志与统计模块

每封邮件都要记录：

- 任务 ID
- 收件人 ID
- 收件人邮箱
- 发信邮箱 ID
- 发信邮箱地址
- 邮件标题
- 发送时间
- 状态
- 失败原因
- SMTP 返回信息
- 重试次数

统计数据：

- 总收件人数
- 已发送数量
- 成功数量
- 失败数量
- 已跳过数量
- 剩余数量
- 今日已发送数量

导出能力：

- 导出失败邮箱
- 导出失败原因
- 导出完整发送日志，第一版可选

### 4.7 退订与黑名单模块

建议第一版就做基础能力。

功能：

- 退订链接
- 退订邮箱记录
- 手动加入黑名单
- 发送任务自动跳过退订和黑名单邮箱

退订链接示例：

```text
If you do not want to receive emails from us, click here to unsubscribe.
```

点击后加入退订名单，后续任务自动跳过。

## 5. 数据库表设计建议

### 5.1 users 用户表

核心字段：

- id
- email
- password_hash
- name
- status
- created_at
- updated_at

### 5.2 sender_mailboxes 发信邮箱表

核心字段：

- id
- user_id
- email
- smtp_host
- smtp_port
- encryption
- smtp_username
- smtp_password_encrypted
- sender_name
- reply_to
- daily_limit
- send_interval_seconds
- status
- last_test_at
- last_test_result
- created_at
- updated_at

### 5.3 recipients 收件人表

核心字段：

- id
- user_id
- email
- name
- company
- country
- group_id
- remark
- status
- created_at
- updated_at

### 5.4 recipient_groups 收件人分组表

核心字段：

- id
- user_id
- name
- created_at
- updated_at

### 5.5 email_templates 邮件模板表

核心字段：

- id
- user_id
- name
- subject
- body
- body_type
- created_at
- updated_at

### 5.6 send_tasks 发送任务表

核心字段：

- id
- user_id
- sender_mailbox_id
- template_id
- name
- recipient_scope
- scheduled_at
- daily_limit
- send_interval_seconds
- status
- started_at
- paused_at
- stopped_at
- completed_at
- created_at
- updated_at

### 5.7 send_task_items 发送任务明细表

每个收件人对应一条待发送明细。

核心字段：

- id
- task_id
- recipient_id
- recipient_email
- rendered_subject
- rendered_body
- status
- scheduled_at
- sending_started_at
- sent_at
- failed_at
- failure_reason
- smtp_response
- retry_count
- created_at
- updated_at

### 5.8 unsubscribe_list 退订名单表

核心字段：

- id
- user_id
- email
- source
- unsubscribed_at

### 5.9 blacklist 黑名单表

核心字段：

- id
- user_id
- email
- reason
- created_at

### 5.10 operation_logs 操作日志表

核心字段：

- id
- user_id
- action
- target_type
- target_id
- ip
- user_agent
- created_at

## 6. 接口设计建议

### 6.1 用户接口

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
POST /api/auth/refresh
PUT  /api/auth/password
GET  /api/me
```

### 6.2 发信邮箱接口

```text
POST   /api/sender-mailboxes/test
POST   /api/sender-mailboxes
GET    /api/sender-mailboxes
GET    /api/sender-mailboxes/:id
PUT    /api/sender-mailboxes/:id
POST   /api/sender-mailboxes/:id/test
PATCH  /api/sender-mailboxes/:id/disable
DELETE /api/sender-mailboxes/:id
```

创建邮箱请求示例：

```json
{
  "email": "marketing@vip.trendzgreen.com",
  "smtpHost": "smtp.exmail.qq.com",
  "smtpPort": 465,
  "encryption": "SSL",
  "smtpUsername": "marketing@vip.trendzgreen.com",
  "smtpPassword": "授权码",
  "senderName": "TrendzGreen",
  "replyTo": "sales@trendzgreen.com",
  "dailyLimit": 100,
  "sendIntervalSeconds": 60,
  "testTo": "test@example.com"
}
```

### 6.3 收件人接口

```text
POST   /api/recipients/import
GET    /api/recipients
DELETE /api/recipients/:id
GET    /api/recipient-groups
POST   /api/recipient-groups
```

### 6.4 模板接口

```text
POST   /api/email-templates
GET    /api/email-templates
GET    /api/email-templates/:id
PUT    /api/email-templates/:id
DELETE /api/email-templates/:id
POST   /api/email-templates/:id/preview
```

### 6.5 发送任务接口

```text
POST  /api/send-tasks
GET   /api/send-tasks
GET   /api/send-tasks/:id
POST  /api/send-tasks/:id/pause
POST  /api/send-tasks/:id/resume
POST  /api/send-tasks/:id/stop
GET   /api/send-tasks/:id/stats
GET   /api/send-tasks/:id/items
GET   /api/send-tasks/:id/export-failed
```

### 6.6 退订和黑名单接口

```text
GET  /unsubscribe/:token
POST /api/blacklist
GET  /api/blacklist
DELETE /api/blacklist/:id
```

## 7. 核心技术难点

### 7.1 任务不能重复、不能漏发

这是项目最大难点。

系统必须保证：

- 发过的不能重复发
- 没发的不能丢
- 服务重启后能继续
- 暂停后不能继续发
- 停止后不能恢复发送
- 达到每日上限后第二天继续

需要依赖：

- 任务表
- 任务明细表
- 单封邮件状态
- 数据库事务或行锁
- Worker 幂等处理

### 7.2 限速发送

不能用普通循环一次性发送完整批次。

错误做法：

```text
for recipient in recipients:
    send_email()
```

正确方式：

```text
每个收件人生成一条任务明细
Worker 按时间、状态、额度逐条取出
每封发送后立即落库
```

需要支持：

- 每日发送上限
- 单封间隔
- 邮箱服务商限制
- 新邮箱预热
- 用户暂停
- 多任务并发时的冲突处理

### 7.3 SMTP 错误处理

SMTP 失败原因复杂，不能只显示“发送失败”。

常见错误：

- 授权码错误
- SMTP 服务器连接失败
- 端口错误
- SSL/TLS 配置错误
- 邮箱服务商拒绝登录
- 发送频率过高
- 收件人不存在
- 内容被拒收
- 账号被限制

错误提示需要转换成用户能看懂的文案：

```text
535 Authentication failed -> 邮箱账号或授权码错误
Connection timeout -> SMTP 服务器连接超时
Recipient address rejected -> 收件人邮箱被拒收
Daily limit exceeded -> 邮箱服务商发送额度已达上限
```

### 7.4 授权码安全

授权码泄露会导致客户邮箱被盗用发信。

必须做到：

- 加密保存
- 不明文回显
- 不写入日志
- 服务端密钥安全管理
- 删除邮箱时清理密文

### 7.5 服务重启后的任务恢复

Worker 可能在发送中崩溃。

需要处理：

- sending 状态超时如何恢复
- 已经提交给 SMTP 但还没记录成功时如何处理
- 是否允许重试
- 如何避免重复发送
- 如何人工确认异常状态

建议：

- 发送前把状态改为 sending
- 发送成功后立即改为 success
- 发送失败后改为 failed 并记录原因
- sending 状态超过一定时间后进入可恢复或待确认状态

### 7.6 变量替换和 HTML 安全

要求：

- 标题支持变量
- 正文支持变量
- 缺失变量有默认处理
- 每个收件人独立渲染
- HTML 内容做安全过滤
- 发送前可预览

### 7.7 合规风险

该项目天然接近营销群发工具，必须避免变成垃圾邮件工具。

第一版建议内置：

- 退订链接
- 黑名单
- 重复发送检查
- 收件人合法来源提示
- 不承诺 100% 送达提示
- SPF/DKIM/DMARC 配置提醒

## 8. 与孚盟 MX 邮箱绑定的关系

孚盟 MX 绑定外部邮箱，本质上也需要邮箱协议配置。

如果要收邮件，需要：

```text
POP3 或 IMAP
```

如果要发邮件，需要：

```text
SMTP
```

孚盟页面上可能只让用户填写邮箱账号和密码，是因为：

- 系统内置了常见邮箱服务商的 SMTP/IMAP 配置
- 页面上的“密码”实际可能是授权码或应用专用密码
- 公司管理员可能提前配置过企业邮箱默认参数
- 用户选择邮箱类型后，系统自动带出服务器和端口

本系统也建议做成两种模式：

```text
快速模式：
选择邮箱服务商 -> 填邮箱账号 -> 填授权码 -> 自动带出 SMTP 配置

高级模式：
手动填写 SMTP 服务器、端口、加密方式、账号、授权码
```

## 9. 第一版开发优先级

第一优先级：

- 用户登录
- 发信邮箱配置
- SMTP 测试
- 收件人导入
- 邮件模板
- 创建发送任务
- 定时发送
- 限速发送
- 发送日志
- 成功/失败统计
- 失败邮箱导出

建议第一版同时做：

- 退订名单
- 黑名单
- 发送前自动跳过退订和黑名单邮箱

后续版本再做：

- SPF/DKIM/DMARC 检测
- 邮箱预热建议
- 打开率统计
- 点击率统计
- A/B 测试
- 多账号轮发
- 自动化营销
- CRM
- 孚盟 MX 数据同步

## 10. 开发周期预估

熟练程序员开发第一版，合理周期：

```text
3-5 周
```

如果要更稳定、异常处理更完整，建议：

```text
4-6 周
```

粗略拆分：

- 需求确认：1-2 天
- 数据库设计：1 天
- 后端基础接口：3-5 天
- 前端后台页面：4-7 天
- SMTP 发信与任务队列：3-5 天
- 收件人导入与模板变量：2-4 天
- 日志统计与导出：2-3 天
- 测试与修复：3-5 天

## 11. 关键结论

这个项目真正的技术核心不是页面，而是：

```text
任务队列可靠性
SMTP 异常处理
限速控制
任务恢复
授权码安全
发送日志完整
合规退订机制
```

第一版只要把这些做好，就是一个可用产品。页面可以先做得朴素，但发送链路必须稳定、可追踪、可恢复。
