import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';
import {
  SupportRequestCategory,
  SupportRequestPriority,
} from '../../../../database/entities/support-request.entity';
import type { CreateSupportRequestInterface } from '../../interfaces/support-request.interface';

export class CreateSupportRequestDto implements CreateSupportRequestInterface {
  @ApiProperty({ example: 'Không xem được báo cáo tồn quỹ', maxLength: 255 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ enum: SupportRequestCategory, default: SupportRequestCategory.SUPPORT })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SupportRequestCategory)
  category?: SupportRequestCategory;

  @ApiPropertyOptional({ enum: SupportRequestPriority, default: SupportRequestPriority.MEDIUM })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SupportRequestPriority)
  priority?: SupportRequestPriority;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;
}
