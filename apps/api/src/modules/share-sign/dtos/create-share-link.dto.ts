import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ShareLinkScope } from './share-link-scope.enum';

export class CreateShareLinkDto {
  @ApiProperty()
  @IsUUID('4')
  acceptanceId!: string;

  @ApiProperty({ example: 'nguoinhan@congty.vn' })
  @IsEmail()
  recipientEmail!: string;

  @ApiPropertyOptional({ enum: [24, 72, 168], default: 72 })
  @IsInt()
  @Min(1)
  @Max(168)
  @IsIn([24, 72, 168])
  expiryHours?: number;

  @ApiPropertyOptional({ enum: ShareLinkScope, default: ShareLinkScope.VIEW_AND_SIGN })
  @IsOptional()
  @IsEnum(ShareLinkScope)
  scope?: ShareLinkScope;
}
