import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PrismaModule } from "../prisma/prisma.module";
import { BlacklistController, UnsubscribeListController } from "./suppressions.controller";
import { SuppressionsService } from "./suppressions.service";

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [UnsubscribeListController, BlacklistController],
  providers: [SuppressionsService],
  exports: [SuppressionsService],
})
export class SuppressionsModule {}
