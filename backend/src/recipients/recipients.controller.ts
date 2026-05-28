import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { ImportRecipientsDto } from "./dto/recipient.dto";
import { RecipientsService } from "./recipients.service";

@Controller("recipients")
@UseGuards(AuthGuard)
export class RecipientsController {
  constructor(private readonly recipients: RecipientsService) {}

  @Post("import")
  importRecipients(@Req() request: AuthenticatedRequest, @Body() body: ImportRecipientsDto) {
    return this.recipients.importRecipients(request.user!.id, body);
  }

  @Get()
  listRecipients(@Req() request: AuthenticatedRequest) {
    return this.recipients.listRecipients(request.user!.id);
  }
}

@Controller("recipient-groups")
@UseGuards(AuthGuard)
export class RecipientGroupsController {
  constructor(private readonly recipients: RecipientsService) {}

  @Get()
  listGroups(@Req() request: AuthenticatedRequest) {
    return this.recipients.listGroups(request.user!.id);
  }
}
