import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
  ValidationArguments,
} from 'class-validator';
import { validateMessage } from '../../../../common/validators/message.validator';

export class RegisterRequestDto {
  @ApiProperty({
    description: 'Họ tên người dùng',
    example: 'Nguyễn Văn A',
    required: true,
    minLength: 2,
    maxLength: 160,
  })
  @IsNotEmpty({
    message: (args: ValidationArguments) => validateMessage.required(args),
  })
  @IsString({
    message: (args: ValidationArguments) => validateMessage.string(args),
  })
  @MinLength(2, {
    message: (args: ValidationArguments) => validateMessage.minLength(args),
  })
  @MaxLength(160, {
    message: (args: ValidationArguments) => validateMessage.maxLength(args),
  })
  name!: string;

  @ApiProperty({
    description: 'Email người dùng',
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
    description: 'Mật khẩu người dùng',
    example: 'StrongPass123!',
    required: true,
    minLength: 8,
    maxLength: 128,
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
  @MaxLength(128, {
    message: (args: ValidationArguments) => validateMessage.maxLength(args),
  })
  password!: string;
}
