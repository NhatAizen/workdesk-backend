import { ValidationArguments } from 'class-validator';

export const validateMessage = {
  required: (args: ValidationArguments) =>
    `${args.property} không được để trống.`,

  string: (args: ValidationArguments) =>
    `${args.property} phải là chuỗi ký tự.`,

  email: (args: ValidationArguments) =>
    `${args.property} không đúng định dạng email.`,

  minLength: (args: ValidationArguments) =>
    `${args.property} phải có ít nhất ${args.constraints[0]} ký tự.`,

  maxLength: (args: ValidationArguments) =>
    `${args.property} không được vượt quá ${args.constraints[0]} ký tự.`,

  enum: (args: ValidationArguments) =>
    `${args.property} không phải là một giá trị hợp lệ.`,
};
