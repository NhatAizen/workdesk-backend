import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { AcceptanceItemInterface, AcceptanceResponseInterface } from '../../interfaces/acceptance.interface';

export class AcceptanceItemResponseDto implements AcceptanceItemInterface {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sourceTaskId!: string;

  @ApiProperty()
  functionName!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: Object })
  sourceTaskSnapshot!: Record<string, unknown>;
}

export class AcceptanceResponseDto implements AcceptanceResponseInterface {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty({ format: 'uuid' })
  workOrderId!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  acceptanceDate!: string | null;

  @ApiPropertyOptional({ nullable: true })
  acceptanceNumber!: string | null;

  @ApiProperty()
  partyA!: string;

  @ApiProperty()
  partyB!: string;

  @ApiProperty()
  conclusion!: string;

  @ApiPropertyOptional({ nullable: true })
  opinion!: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  signedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  contentHash!: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  issuedAt!: Date | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  issuedBy!: string | null;

  @ApiProperty({ type: Date })
  createdAt!: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  modifiedAt!: Date | null;

  @ApiProperty({ type: [AcceptanceItemResponseDto] })
  items!: AcceptanceItemResponseDto[];
}
