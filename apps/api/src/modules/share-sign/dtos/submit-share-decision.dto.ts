import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SubmitShareDecisionDto {
  @ApiProperty({ enum: ['Chấp nhận nghiệm thu', 'Không nghiệm thu'] })
  @IsIn(['Chấp nhận nghiệm thu', 'Không nghiệm thu'])
  decision!: 'Chấp nhận nghiệm thu' | 'Không nghiệm thu';

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
