import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { ResolveSupportRequestInterface } from '../../interfaces/support-request.interface';

export class ResolveSupportRequestDto implements ResolveSupportRequestInterface {
  @ApiProperty({ maxLength: 2000, example: 'Đã sửa lỗi và kiểm tra lại báo cáo.' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  resolutionNote!: string;
}
