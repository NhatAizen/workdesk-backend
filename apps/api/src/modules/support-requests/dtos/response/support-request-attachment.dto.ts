import { ApiProperty } from '@nestjs/swagger';

export class SupportRequestAttachmentDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  mime!: string;

  @ApiProperty()
  size!: number;

  @ApiProperty()
  checksum!: string;

  @ApiProperty()
  createdAt!: Date;
}
