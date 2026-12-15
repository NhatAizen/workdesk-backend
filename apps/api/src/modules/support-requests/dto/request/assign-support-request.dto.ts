import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';
import type { AssignSupportRequestInterface } from '../../interfaces/support-request.interface';

export class AssignSupportRequestDto implements AssignSupportRequestInterface {
  @ApiProperty({ format: 'uuid', nullable: true, description: 'UUID người xử lý, null để bỏ gán' })
  @ValidateIf((_object, value) => value !== null)
  @IsUUID('4')
  assigneeId!: string | null;
}
