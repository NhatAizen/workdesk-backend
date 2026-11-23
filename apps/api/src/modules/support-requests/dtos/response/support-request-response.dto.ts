import { ApiProperty } from '@nestjs/swagger';
import { SupportRequestCategory } from '../../constants/enums/support-request-category.enum';
import { SupportRequestPriority } from '../../constants/enums/support-request-priority.enum';
import { SupportRequestStatus } from '../../constants/enums/support-request-status.enum';

export class SupportRequestResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'YC-0001' })
  code!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  requesterId!: string;

  @ApiProperty({ required: false, nullable: true })
  departmentId!: string | null;

  @ApiProperty({ enum: SupportRequestPriority })
  priority!: SupportRequestPriority;

  @ApiProperty({ enum: SupportRequestCategory })
  category!: SupportRequestCategory;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: SupportRequestStatus })
  status!: SupportRequestStatus;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ required: false, nullable: true })
  closedAt!: Date | null;

  @ApiProperty({ required: false, nullable: true })
  assigneeId!: string | null;

  @ApiProperty({ required: false, nullable: true })
  closeReason!: string | null;
}
