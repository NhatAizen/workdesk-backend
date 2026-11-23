import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { validateMessage } from '../../../../common/validators/message.validator';
import { SupportRequestCategory } from '../../constants/enums/support-request-category.enum';
import { SupportRequestPriority } from '../../constants/enums/support-request-priority.enum';

export class CreateSupportRequestDto {
  @ApiProperty({
    description: 'Tên yêu cầu hỗ trợ',
    example: 'Điều chỉnh bộ lọc báo cáo tồn quỹ',
    maxLength: 240,
  })
  @IsNotEmpty({ message: (args) => validateMessage.required(args) })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: (args) => validateMessage.string(args) })
  @MaxLength(240, { message: (args) => validateMessage.maxLength(args) })
  title!: string;

  @ApiPropertyOptional({ description: 'Bộ phận liên quan' })
  @IsOptional()
  @IsUUID('4', { message: 'departmentId phải là UUID hợp lệ.' })
  departmentId?: string;

  @ApiPropertyOptional({
    enum: SupportRequestPriority,
    default: SupportRequestPriority.MEDIUM,
  })
  @IsOptional()
  @IsEnum(SupportRequestPriority, { message: (args) => validateMessage.enum(args) })
  priority?: SupportRequestPriority;

  @ApiPropertyOptional({
    enum: SupportRequestCategory,
    default: SupportRequestCategory.SUPPORT,
  })
  @IsOptional()
  @IsEnum(SupportRequestCategory, { message: (args) => validateMessage.enum(args) })
  category?: SupportRequestCategory;

  @ApiPropertyOptional({
    description: 'Hiện trạng, mong muốn hoặc ảnh hưởng',
  })
  @IsOptional()
  @IsString({ message: (args) => validateMessage.string(args) })
  description?: string;
}
