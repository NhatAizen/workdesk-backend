import { ApiProperty } from '@nestjs/swagger';

export class SupportRequestHistoryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  actorId!: string | null;

  @ApiProperty()
  event!: string;

  @ApiProperty()
  metadata!: Record<string, unknown>;

  @ApiProperty()
  createdAt!: Date;
}
