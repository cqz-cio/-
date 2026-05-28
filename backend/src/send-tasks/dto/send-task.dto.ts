import { IsArray, IsDateString, IsInt, IsOptional, IsString, Min } from "class-validator";

export class CreateSendTaskDto {
  @IsString()
  name!: string;

  @IsString()
  senderMailboxId!: string;

  @IsString()
  templateId!: string;

  @IsOptional()
  @IsString()
  recipientGroupId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipientIds?: string[];

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  dailyLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sendIntervalSeconds?: number;
}
