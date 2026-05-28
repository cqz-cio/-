import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    if (!process.env.DATABASE_URL || process.env.PRISMA_DISABLED === "true") {
      return;
    }

    await this.$connect();
  }

  async onModuleDestroy() {
    if (!process.env.DATABASE_URL || process.env.PRISMA_DISABLED === "true") {
      return;
    }

    await this.$disconnect();
  }
}
