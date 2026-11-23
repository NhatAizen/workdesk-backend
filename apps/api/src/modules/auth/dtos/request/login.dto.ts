import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  ValidationArguments,
} from 'class-validator';
import { validateMessage } from '../../../../common/validators/message.validator';

export class LoginRequestDto {
  @ApiProperty({
    description: 'Email đăng nhập',
    example: 'user@example.com',
    required: true,
  })
  @IsNotEmpty({
    message: (args: ValidationArguments) => validateMessage.required(args),
  })
  @IsEmail(
    {},
    {
      message: (args: ValidationArguments) => validateMessage.email(args),
    },
  )
  email!: string;

  @ApiProperty({
    description: 'Mật khẩu đăng nhập',
    example: 'StrongPass123!',
    required: true,
    minLength: 8,
  })
  @IsNotEmpty({
    message: (args: ValidationArguments) => validateMessage.required(args),
  })
  @IsString({
    message: (args: ValidationArguments) => validateMessage.string(args),
  })
  @MinLength(8, {
    message: (args: ValidationArguments) => validateMessage.minLength(args),
  })
  password!: string;
}
