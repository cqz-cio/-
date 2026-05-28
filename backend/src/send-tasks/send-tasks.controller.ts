import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { CreateSendTaskDto } from "./dto/send-task.dto";
import { SendTasksService } from "./send-tasks.service";

@Controller("send-tasks")
@UseGuards(AuthGuard)
export class SendTasksController {
  constructor(private readonly sendTasks: SendTasksService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() body: CreateSendTaskDto) {
    return this.sendTasks.create(request.user!.id, body);
  }

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.sendTasks.list(request.user!.id);
  }

  @Get(":id")
  get(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.get(request.user!.id, id);
  }

  @Get(":id/items")
  listItems(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.listItems(request.user!.id, id);
  }

  @Post(":id/pause")
  pause(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.pause(request.user!.id, id);
  }

  @Post(":id/resume")
  resume(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.resume(request.user!.id, id);
  }

  @Post(":id/stop")
  stop(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.stop(request.user!.id, id);
  }

  @Get(":id/failed-export")
  failedExport(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.sendTasks.failedExport(request.user!.id, id);
  }
}
