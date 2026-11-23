import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { validateMessage } from '../../../../common/validators/message.validator';
import { SupportRequestCategory } from '../../constants/enums/support-request-category.enum';
import { SupportRequestPriority } from '../../constants/enums/support-request-priority.enum';

export class UpdateSupportRequestDto {
  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @IsNotEmpty({ message: (args) => validateMessage.required(args) })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: (args) => validateMessage.string(args) })
  @MaxLength(240, { message: (args) => validateMessage.maxLength(args) })
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4', { message: 'departmentId phải là UUID hợp lệ.' })
  departmentId?: string;

  @ApiPropertyOptional({ enum: SupportRequestPriority })
  @IsOptional()
  @IsEnum(SupportRequestPriority, { message: (args) => validateMessage.enum(args) })
  priority?: SupportRequestPriority;

  @ApiPropertyOptional({ enum: SupportRequestCategory })
  @IsOptional()
  @IsEnum(SupportRequestCategory, { message: (args) => validateMessage.enum(args) })
  category?: SupportRequestCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: (args) => validateMessage.string(args) })
  description?: string;
}
