import { IsArray, IsEmail, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

export class ImportRecipientRowDto {
  @IsString()
  email!: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  remark?: string;
}

export class ImportRecipientsDto {
  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsString()
  groupName?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportRecipientRowDto)
  recipients!: ImportRecipientRowDto[];
}

export class InvalidRecipientRow {
  index!: number;
  email!: string;
  reason!: string;
}

export class ImportRecipientsResult {
  importedCount!: number;
  duplicateCount!: number;
  invalidRows!: InvalidRecipientRow[];
}
