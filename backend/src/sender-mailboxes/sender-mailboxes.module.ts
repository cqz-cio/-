import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CryptoModule } from "../crypto/crypto.module";
import { PrismaModule } from "../prisma/prisma.module";
import { PrismaSenderMailboxRepository } from "./prisma-sender-mailbox.repository";
import {
  InMemorySenderMailboxRepository,
  SENDER_MAILBOX_REPOSITORY,
} from "./sender-mailbox.repository";
import { SenderMailboxesController } from "./sender-mailboxes.controller";
import { SenderMailboxesService } from "./sender-mailboxes.service";
import { SMTP_TRANSPORT_FACTORY, SmtpTesterService } from "./smtp-tester.service";
import * as nodemailer from "nodemailer";

@Module({
  imports: [AuthModule, CryptoModule, PrismaModule],
  controllers: [SenderMailboxesController],
  providers: [
    SenderMailboxesService,
    SmtpTesterService,
    InMemorySenderMailboxRepository,
    PrismaSenderMailboxRepository,
    {
      provide: SMTP_TRANSPORT_FACTORY,
      useValue: nodemailer.createTransport,
    },
    {
      provide: SENDER_MAILBOX_REPOSITORY,
      useFactory: (
        memoryRepository: InMemorySenderMailboxRepository,
        prismaRepository: PrismaSenderMailboxRepository,
      ) => {
        return process.env.SENDER_MAILBOX_REPOSITORY === "memory"
          ? memoryRepository
          : prismaRepository;
      },
      inject: [InMemorySenderMailboxRepository, PrismaSenderMailboxRepository],
    },
  ],
})
export class SenderMailboxesModule {}
