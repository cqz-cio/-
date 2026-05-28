import { IsEmail, IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from "class-validator";
import { MailboxEncryption } from "../sender-mailbox.types";

export class SenderMailboxDto {
  @IsEmail()
  email!: string;

  @IsString()
  smtpHost!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  smtpPort!: number;

  @IsIn(["SSL", "STARTTLS", "TLS", "NONE"])
  encryption!: MailboxEncryption;

  @IsString()
  smtpUsername!: string;

  @IsString()
  @MinLength(1)
  smtpPassword!: string;

  @IsOptional()
  @IsString()
  senderName?: string;

  @IsOptional()
  @IsEmail()
  replyTo?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  dailyLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sendIntervalSeconds?: number;

  @IsOptional()
  @IsEmail()
  testTo?: string;
}
