import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { UpdateAcceptanceInterface, UpdateAcceptanceItemInterface } from '../../interfaces/acceptance.interface';

export class UpdateAcceptanceItemDto implements UpdateAcceptanceItemInterface {
  @ApiProperty({ format: 'uuid', description: 'Task đã hoàn thành được đưa vào biên bản' })
  @IsUUID('4')
  sourceTaskId!: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  functionName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateAcceptanceDto implements UpdateAcceptanceInterface {
  @ApiPropertyOptional({ type: [UpdateAcceptanceItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateAcceptanceItemDto)
  items?: UpdateAcceptanceItemDto[];

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  acceptanceDate?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  acceptanceNumber?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  partyA?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  partyB?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  conclusion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  opinion?: string;
}
