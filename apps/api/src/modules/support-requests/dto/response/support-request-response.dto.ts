import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
} from '../../../../database/entities/support-request.entity';
import type { SupportRequestResponseInterface } from '../../interfaces/support-request.interface';

export class SupportRequestResponseDto implements SupportRequestResponseInterface {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: SupportRequestCategory })
  category!: SupportRequestCategory;

  @ApiProperty({ enum: SupportRequestPriority })
  priority!: SupportRequestPriority;

  @ApiProperty({ enum: SupportRequestStatus })
  status!: SupportRequestStatus;

  @ApiProperty({ format: 'uuid' })
  requesterId!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  departmentId!: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  assigneeId!: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  closedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  resolutionNote!: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  resolvedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  closeReason!: string | null;

  @ApiProperty({ type: Date })
  createdAt!: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  modifiedAt!: Date | null;
}
