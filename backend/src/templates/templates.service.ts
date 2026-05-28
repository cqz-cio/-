import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CreateTemplateDto, PreviewTemplateDto } from "./dto/template.dto";

const SUPPORTED_VARIABLES = new Set(["name", "email", "company", "country"]);

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  createTemplate(userId: string, input: CreateTemplateDto) {
    return this.prisma.emailTemplate.create({
      data: {
        userId,
        name: input.name.trim(),
        subject: input.subject,
        body: input.body,
        bodyType: input.bodyType ?? "html",
      },
    });
  }

  listTemplates(userId: string) {
    return this.prisma.emailTemplate.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async getTemplate(userId: string, id: string) {
    const template = await this.prisma.emailTemplate.findFirst({
      where: { id, userId },
    });

    if (!template) {
      throw new NotFoundException("Template not found");
    }

    return template;
  }

  async preview(userId: string, id: string, input: PreviewTemplateDto) {
    const template = await this.getTemplate(userId, id);
    const variables = await this.resolveVariables(userId, input);

    return {
      renderedSubject: this.render(template.subject, variables),
      renderedBody: this.render(template.body, variables),
    };
  }

  private async resolveVariables(userId: string, input: PreviewTemplateDto) {
    if (input.recipientId) {
      const recipient = await this.prisma.recipient.findFirst({
        where: { id: input.recipientId, userId },
      });

      if (!recipient) {
        throw new NotFoundException("Recipient not found");
      }

      return {
        email: recipient.email,
        name: recipient.name ?? "",
        company: recipient.company ?? "",
        country: recipient.country ?? "",
      };
    }

    return input.variables ?? {};
  }

  private render(template: string, variables: Record<string, string | null | undefined>) {
    return template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, key: string) => {
      if (!SUPPORTED_VARIABLES.has(key)) {
        return "";
      }

      return variables[key] ?? "";
    });
  }
}
