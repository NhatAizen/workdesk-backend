import { ApiProperty } from '@nestjs/swagger';
import { GetProfileResponseDto } from './get-profile.dto';

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ type: GetProfileResponseDto })
  user!: GetProfileResponseDto;
}
