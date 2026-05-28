import { BadRequestException, Inject, Injectable, Optional } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import { SenderMailboxInput } from "./sender-mailbox.types";

export const SMTP_TRANSPORT_FACTORY = "SMTP_TRANSPORT_FACTORY";

export interface SmtpTestResult {
  verified: boolean;
  message: string;
}

interface TransporterLike {
  verify(): Promise<unknown>;
  sendMail(options: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    text: string;
  }): Promise<unknown>;
}

export type CreateTransport = (options: {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  auth: {
    user: string;
    pass: string;
  };
}) => TransporterLike;

@Injectable()
export class SmtpTesterService {
  private readonly createTransport: CreateTransport;

  constructor(
    @Optional()
    @Inject(SMTP_TRANSPORT_FACTORY)
    createTransport?: CreateTransport,
  ) {
    this.createTransport = createTransport ?? (nodemailer.createTransport as CreateTransport);
  }

  async test(input: SenderMailboxInput): Promise<SmtpTestResult> {
    const transporter = this.createTransport({
      host: input.smtpHost,
      port: input.smtpPort,
      secure: input.encryption === "SSL",
      requireTLS: input.encryption === "STARTTLS" || input.encryption === "TLS",
      auth: {
        user: input.smtpUsername,
        pass: input.smtpPassword,
      },
    });

    try {
      await transporter.verify();

      if (input.testTo) {
        await transporter.sendMail({
          from: this.formatFrom(input),
          to: input.testTo,
          replyTo: input.replyTo,
          subject: "SMTP 测试邮件",
          text: "这是一封 SMTP 测试邮件。如果你收到，说明发信邮箱配置可用。",
        });

        return {
          verified: true,
          message: "SMTP 测试成功，测试邮件已发送。",
        };
      }

      return {
        verified: true,
        message: "SMTP 测试成功。",
      };
    } catch (error) {
      throw new BadRequestException(this.toFriendlyError(error));
    }
  }

  private formatFrom(input: SenderMailboxInput) {
    if (!input.senderName) {
      return input.email;
    }

    return `"${input.senderName}" <${input.email}>`;
  }

  private toFriendlyError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    if (/535|auth|authentication|invalid login/i.test(message)) {
      return "邮箱账号或授权码错误，请确认已开启 SMTP 服务并使用授权码";
    }

    if (/timeout|etimedout/i.test(message)) {
      return "SMTP 服务器连接超时，请检查服务器地址和端口";
    }

    if (/UNABLE_TO_VERIFY_LEAF_SIGNATURE|unable to verify the first certificate|SELF_SIGNED_CERT_IN_CHAIN|certificate chain/i.test(message)) {
      return "本机 Node 证书库无法验证 SMTP 证书链，请用 NODE_OPTIONS=--use-system-ca 启动后端后重试";
    }

    if (/tls|ssl|certificate/i.test(message)) {
      return "TLS/SSL 握手失败，请检查加密方式和端口是否匹配";
    }

    if (/quota|limit|too many/i.test(message)) {
      return "邮箱服务商限制发送频率或额度，请降低发送速度或稍后再试";
    }

    return `SMTP 测试失败：${message}`;
  }
}
