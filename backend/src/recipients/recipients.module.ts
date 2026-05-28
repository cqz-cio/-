import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PrismaModule } from "../prisma/prisma.module";
import { RecipientGroupsController, RecipientsController } from "./recipients.controller";
import { RecipientsService } from "./recipients.service";

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [RecipientsController, RecipientGroupsController],
  providers: [RecipientsService],
  exports: [RecipientsService],
})
export class RecipientsModule {}
