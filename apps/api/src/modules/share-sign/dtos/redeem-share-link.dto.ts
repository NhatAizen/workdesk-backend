import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RedeemShareLinkDto {
  @ApiProperty({ description: 'Token share link ngẫu nhiên' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;
}
