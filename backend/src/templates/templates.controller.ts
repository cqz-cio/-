import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { CreateTemplateDto, PreviewTemplateDto } from "./dto/template.dto";
import { TemplatesService } from "./templates.service";

@Controller("templates")
@UseGuards(AuthGuard)
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() body: CreateTemplateDto) {
    return this.templates.createTemplate(request.user!.id, body);
  }

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.templates.listTemplates(request.user!.id);
  }

  @Get(":id")
  get(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.templates.getTemplate(request.user!.id, id);
  }

  @Post(":id/preview")
  preview(@Req() request: AuthenticatedRequest, @Param("id") id: string, @Body() body: PreviewTemplateDto) {
    return this.templates.preview(request.user!.id, id, body);
  }
}
