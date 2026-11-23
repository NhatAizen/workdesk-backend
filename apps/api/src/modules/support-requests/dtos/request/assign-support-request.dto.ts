import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AssignSupportRequestDto {
  @ApiProperty({ description: 'UUID người phụ trách' })
  @IsUUID('4', { message: 'assigneeId phải là UUID hợp lệ.' })
  assigneeId!: string;
}
