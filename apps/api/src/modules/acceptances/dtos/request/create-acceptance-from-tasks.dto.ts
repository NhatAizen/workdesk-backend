import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import type { CreateAcceptanceFromTasksInterface } from '../../interfaces/acceptance.interface';

export class CreateAcceptanceFromTasksDto implements CreateAcceptanceFromTasksInterface {
  @ApiProperty({ description: 'UUID phiếu công việc' })
  @IsUUID('4')
  workOrderId!: string;

  @ApiProperty({ description: 'Danh sách UUID task đã hoàn thành', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  taskIds!: string[];

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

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

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  acceptanceDate?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  acceptanceNumber?: string;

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
