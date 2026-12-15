import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { AcceptanceStatus } from '../../constants/acceptance-status.enum';
import type { ListAcceptancesQueryInterface } from '../../interfaces/acceptance.interface';

export class ListAcceptancesQuery implements ListAcceptancesQueryInterface {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  workOrderId?: string;

  @ApiPropertyOptional({ enum: AcceptanceStatus })
  @IsOptional()
  @IsEnum(AcceptanceStatus)
  status?: AcceptanceStatus;

  @ApiPropertyOptional({ maxLength: 255, description: 'Tìm theo mã hoặc tên biên bản' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(255)
  search?: string;
}
