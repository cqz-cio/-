import { IsEmail, IsOptional, IsString } from "class-validator";

export class EmailSuppressionDto {
  @IsEmail()
  email!: string;
}

export class AddUnsubscribeDto extends EmailSuppressionDto {}

export class AddBlacklistDto extends EmailSuppressionDto {
  @IsOptional()
  @IsString()
  reason?: string;
}
