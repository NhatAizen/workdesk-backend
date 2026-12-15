import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { RejectSupportRequestInterface } from '../../interfaces/support-request.interface';

export class RejectSupportRequestDto implements RejectSupportRequestInterface {
  @ApiProperty({ maxLength: 2000, example: 'Kết quả chưa đáp ứng yêu cầu; vui lòng kiểm tra lại.' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}
