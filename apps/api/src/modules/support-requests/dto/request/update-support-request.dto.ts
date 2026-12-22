import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';
import {
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
} from '../../../../database/entities/support-request.entity';
import type { UpdateSupportRequestInterface } from '../../interfaces/support-request.interface';

export class UpdateSupportRequestDto implements UpdateSupportRequestInterface {
  @ApiPropertyOptional({ maxLength: 255 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ enum: SupportRequestCategory })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SupportRequestCategory)
  category?: SupportRequestCategory;

  @ApiPropertyOptional({ enum: SupportRequestPriority })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SupportRequestPriority)
  priority?: SupportRequestPriority;

  @ApiPropertyOptional({ enum: SupportRequestStatus })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SupportRequestStatus)
  status?: SupportRequestStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;
}
