import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { SenderMailboxDto } from "./dto/sender-mailbox.dto";
import { SenderMailboxesService } from "./sender-mailboxes.service";

@Controller("sender-mailboxes")
@UseGuards(AuthGuard)
export class SenderMailboxesController {
  constructor(private readonly senderMailboxes: SenderMailboxesService) {}

  @Post("test")
  test(@Body() body: SenderMailboxDto) {
    return this.senderMailboxes.testConfig(body);
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() body: SenderMailboxDto) {
    return this.senderMailboxes.create(request.user!.id, body);
  }

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.senderMailboxes.list(request.user!.id);
  }
}
