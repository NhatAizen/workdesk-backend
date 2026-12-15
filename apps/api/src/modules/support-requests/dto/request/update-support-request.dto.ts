import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import {
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
} from '../../../../database/entities/support-request.entity';
import type { UpdateSupportRequestInterface } from '../../interfaces/support-request.interface';

export class UpdateSupportRequestDto implements UpdateSupportRequestInterface {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ enum: SupportRequestCategory })
  @IsOptional()
  @IsEnum(SupportRequestCategory)
  category?: SupportRequestCategory;

  @ApiPropertyOptional({ enum: SupportRequestPriority })
  @IsOptional()
  @IsEnum(SupportRequestPriority)
  priority?: SupportRequestPriority;

  @ApiPropertyOptional({ enum: SupportRequestStatus })
  @IsOptional()
  @IsEnum(SupportRequestStatus)
  status?: SupportRequestStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;
}
