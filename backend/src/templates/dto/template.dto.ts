import { IsIn, IsObject, IsOptional, IsString } from "class-validator";

export class CreateTemplateDto {
  @IsString()
  name!: string;

  @IsString()
  subject!: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsIn(["html", "text"])
  bodyType?: string;
}

export class PreviewTemplateDto {
  @IsOptional()
  @IsObject()
  variables?: Record<string, string | null | undefined>;

  @IsOptional()
  @IsString()
  recipientId?: string;
}
