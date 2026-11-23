import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { validateMessage } from '../../../../common/validators/message.validator';

export class CloseSupportRequestDto {
  @ApiProperty({ description: 'Lý do đóng yêu cầu', maxLength: 2000 })
  @IsNotEmpty({ message: (args) => validateMessage.required(args) })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: (args) => validateMessage.string(args) })
  @MaxLength(2000, { message: (args) => validateMessage.maxLength(args) })
  reason!: string;
}
