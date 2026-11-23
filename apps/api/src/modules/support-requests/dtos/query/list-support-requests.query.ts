import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { validateMessage } from '../../../../common/validators/message.validator';
import { SupportRequestStatus } from '../../constants/enums/support-request-status.enum';

export class ListSupportRequestsQuery {
  @ApiPropertyOptional({ description: 'Tìm theo mã, tiêu đề hoặc mô tả' })
  @IsOptional()
  @IsString({ message: (args) => validateMessage.string(args) })
  @MaxLength(100, { message: (args) => validateMessage.maxLength(args) })
  search?: string;

  @ApiPropertyOptional({ enum: SupportRequestStatus })
  @IsOptional()
  @IsEnum(SupportRequestStatus, { message: (args) => validateMessage.enum(args) })
  status?: SupportRequestStatus;
}
