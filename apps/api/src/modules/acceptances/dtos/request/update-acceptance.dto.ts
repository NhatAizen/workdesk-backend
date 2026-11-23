import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateNested } from 'class-validator';
import { AcceptanceStatus } from '../../constants/acceptance-status.enum';

export class UpdateAcceptanceItemDto {
  @IsUUID('4')
  @IsString()
  id!: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(240)
  functionName?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateAcceptanceDto {
  @ApiPropertyOptional({ type: [UpdateAcceptanceItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateAcceptanceItemDto)
  items?: UpdateAcceptanceItemDto[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  acceptanceDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  acceptanceNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  partyA?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  partyB?: string;

  @ApiPropertyOptional({ enum: AcceptanceStatus })
  @IsOptional()
  @IsEnum(AcceptanceStatus)
  conclusion?: AcceptanceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  opinion?: string;
}
