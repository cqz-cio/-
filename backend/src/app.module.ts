import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { HealthController } from "./health/health.controller";
import { RecipientsModule } from "./recipients/recipients.module";
import { SendTasksModule } from "./send-tasks/send-tasks.module";
import { SenderMailboxesModule } from "./sender-mailboxes/sender-mailboxes.module";
import { SuppressionsModule } from "./suppressions/suppressions.module";
import { TemplatesModule } from "./templates/templates.module";

@Module({
  imports: [
    AuthModule,
    SenderMailboxesModule,
    RecipientsModule,
    TemplatesModule,
    SuppressionsModule,
    SendTasksModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
