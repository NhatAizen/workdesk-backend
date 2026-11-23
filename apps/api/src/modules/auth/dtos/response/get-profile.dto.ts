import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../constants/enums/user-role.enum';

export class GetProfileResponseDto {
  @ApiProperty({ example: '8d2a7f6a-4e8d-4c8f-9f35-9b5b4b1f1f10' })
  id!: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  name!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.REQUESTER })
  role!: UserRole;

  @ApiProperty({ required: false, nullable: true })
  departmentId!: string | null;

  @ApiProperty()
  canViewFinance!: boolean;
}
