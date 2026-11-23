import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { validateMessage } from '../../../../common/validators/message.validator';
import { SupportRequestStatus } from '../../constants/enums/support-request-status.enum';

export class UpdateSupportRequestStatusDto {
  @ApiProperty({ enum: SupportRequestStatus })
  @IsEnum(SupportRequestStatus, { message: (args) => validateMessage.enum(args) })
  status!: SupportRequestStatus;
}
