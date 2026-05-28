import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ImportRecipientsDto, ImportRecipientsResult } from "./dto/recipient.dto";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class RecipientsService {
  constructor(private readonly prisma: PrismaService) {}

  async importRecipients(userId: string, input: ImportRecipientsDto): Promise<ImportRecipientsResult> {
    const group = await this.resolveGroup(userId, input.groupId, input.groupName);
    const seen = new Set<string>();
    const invalidRows: ImportRecipientsResult["invalidRows"] = [];
    let importedCount = 0;
    let duplicateCount = 0;

    for (const [index, row] of (input.recipients ?? []).entries()) {
      const email = this.normalizeEmail(row.email);

      if (!this.isValidEmail(email)) {
        invalidRows.push({ index, email: row.email, reason: "Invalid email format" });
        continue;
      }

      if (seen.has(email)) {
        duplicateCount += 1;
        continue;
      }
      seen.add(email);

      const existing = await this.prisma.recipient.findUnique({
        where: { userId_email: { userId, email } },
      });

      if (existing) {
        duplicateCount += 1;
        continue;
      }

      await this.prisma.recipient.create({
        data: {
          userId,
          groupId: group?.id,
          email,
          name: this.cleanOptional(row.name),
          company: this.cleanOptional(row.company),
          country: this.cleanOptional(row.country),
          remark: this.cleanOptional(row.remark),
        },
      });
      importedCount += 1;
    }

    return { importedCount, duplicateCount, invalidRows };
  }

  listRecipients(userId: string) {
    return this.prisma.recipient.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { group: true },
    });
  }

  listGroups(userId: string) {
    return this.prisma.recipientGroup.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  private async resolveGroup(userId: string, groupId?: string, groupName?: string) {
    if (groupId) {
      return this.prisma.recipientGroup.findFirst({
        where: { id: groupId, userId },
      });
    }

    const name = groupName?.trim();
    if (!name) {
      return null;
    }

    return this.prisma.recipientGroup.upsert({
      where: { userId_name: { userId, name } },
      create: { userId, name },
      update: {},
    });
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private isValidEmail(email: string) {
    return EMAIL_PATTERN.test(email);
  }

  private cleanOptional(value?: string) {
    const cleaned = value?.trim();
    return cleaned || undefined;
  }
}
