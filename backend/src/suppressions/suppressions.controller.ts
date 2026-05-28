import { Body, Controller, Delete, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { AddBlacklistDto, AddUnsubscribeDto, EmailSuppressionDto } from "./dto/suppression.dto";
import { SuppressionsService } from "./suppressions.service";

@Controller("unsubscribe-list")
@UseGuards(AuthGuard)
export class UnsubscribeListController {
  constructor(private readonly suppressions: SuppressionsService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.suppressions.listUnsubscribe(request.user!.id);
  }

  @Post()
  add(@Req() request: AuthenticatedRequest, @Body() body: AddUnsubscribeDto) {
    return this.suppressions.addUnsubscribe(request.user!.id, body);
  }

  @Delete()
  remove(
    @Req() request: AuthenticatedRequest,
    @Body() body: Partial<EmailSuppressionDto>,
    @Query("email") email?: string,
  ) {
    return this.suppressions.removeUnsubscribe(request.user!.id, body.email ?? email ?? "");
  }
}

@Controller("blacklist")
@UseGuards(AuthGuard)
export class BlacklistController {
  constructor(private readonly suppressions: SuppressionsService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.suppressions.listBlacklist(request.user!.id);
  }

  @Post()
  add(@Req() request: AuthenticatedRequest, @Body() body: AddBlacklistDto) {
    return this.suppressions.addBlacklist(request.user!.id, body);
  }

  @Delete()
  remove(
    @Req() request: AuthenticatedRequest,
    @Body() body: Partial<EmailSuppressionDto>,
    @Query("email") email?: string,
  ) {
    return this.suppressions.removeBlacklist(request.user!.id, body.email ?? email ?? "");
  }
}
