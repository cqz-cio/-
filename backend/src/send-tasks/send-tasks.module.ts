import { Module } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import { AuthModule } from "../auth/auth.module";
import { CryptoModule } from "../crypto/crypto.module";
import { SecretCryptoService } from "../crypto/secret-crypto.service";
import { PrismaModule } from "../prisma/prisma.module";
import {
  SEND_TASKS_REPOSITORY,
  InMemorySendTasksRepository,
  PrismaSendTasksRepository,
} from "./send-tasks.repository";
import { SendTaskProcessorService, SEND_TASK_TRANSPORT_FACTORY } from "./send-task-processor.service";
import { SendTasksController } from "./send-tasks.controller";
import { SendTasksService } from "./send-tasks.service";

@Module({
  imports: [AuthModule, CryptoModule, PrismaModule],
  controllers: [SendTasksController],
  providers: [
    SendTasksService,
    SendTaskProcessorService,
    InMemorySendTasksRepository,
    PrismaSendTasksRepository,
    {
      provide: SEND_TASKS_REPOSITORY,
      useFactory: (
        memoryRepository: InMemorySendTasksRepository,
        prismaRepository: PrismaSendTasksRepository,
      ) => {
        return process.env.SEND_TASKS_REPOSITORY === "memory" ? memoryRepository : prismaRepository;
      },
      inject: [InMemorySendTasksRepository, PrismaSendTasksRepository],
    },
    {
      provide: SEND_TASK_TRANSPORT_FACTORY,
      useFactory: (crypto: SecretCryptoService) => (mailbox: {
        smtpHost: string;
        smtpPort: number;
        encryption: string;
        smtpUsername: string;
        smtpPasswordEncrypted: string;
      }) =>
        nodemailer.createTransport({
          host: mailbox.smtpHost,
          port: mailbox.smtpPort,
          secure: mailbox.encryption === "SSL",
          requireTLS: mailbox.encryption === "STARTTLS" || mailbox.encryption === "TLS",
          auth: {
            user: mailbox.smtpUsername,
            pass: crypto.decrypt(mailbox.smtpPasswordEncrypted),
          },
        }),
      inject: [SecretCryptoService],
    },
  ],
  exports: [SendTasksService, SendTaskProcessorService],
})
export class SendTasksModule {}
