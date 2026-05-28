import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AddBlacklistDto, AddUnsubscribeDto } from "./dto/suppression.dto";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class SuppressionsService {
  constructor(private readonly prisma: PrismaService) {}

  listUnsubscribe(userId: string) {
    return this.prisma.unsubscribeEntry.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  addUnsubscribe(userId: string, input: AddUnsubscribeDto) {
    const email = this.normalizeEmail(input.email);

    return this.prisma.unsubscribeEntry.upsert({
      where: { userId_email: { userId, email } },
      create: { userId, email, source: "manual" },
      update: {},
    });
  }

  removeUnsubscribe(userId: string, emailInput: string) {
    const email = this.normalizeEmail(emailInput);

    return this.prisma.unsubscribeEntry.deleteMany({
      where: { userId, email },
    });
  }

  listBlacklist(userId: string) {
    return this.prisma.blacklistEntry.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  addBlacklist(userId: string, input: AddBlacklistDto) {
    const email = this.normalizeEmail(input.email);
    const reason = input.reason?.trim() || undefined;

    return this.prisma.blacklistEntry.upsert({
      where: { userId_email: { userId, email } },
      create: { userId, email, reason },
      update: { reason },
    });
  }

  removeBlacklist(userId: string, emailInput: string) {
    const email = this.normalizeEmail(emailInput);

    return this.prisma.blacklistEntry.deleteMany({
      where: { userId, email },
    });
  }

  private normalizeEmail(emailInput: string) {
    const email = emailInput.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      throw new BadRequestException("Invalid email format");
    }

    return email;
  }
}
