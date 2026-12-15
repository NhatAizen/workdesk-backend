import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { CloseSupportRequestInterface } from '../../interfaces/support-request.interface';

export class CloseSupportRequestDto implements CloseSupportRequestInterface {
  @ApiPropertyOptional({ type: String, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  closeReason?: string | null;
}
