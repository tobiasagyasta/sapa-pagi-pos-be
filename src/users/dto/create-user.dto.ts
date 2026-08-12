import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../common/enums/user-role.enum';
import {
  trimLowercaseString,
  trimString,
} from '../../common/transformers/string.transformers';

export class CreateUserDto {
  @ApiProperty({ example: 'Admin' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'admin@sapapagi.test' })
  @Transform(trimLowercaseString)
  @IsEmail()
  @MaxLength(180)
  email!: string;

  @ApiProperty({ example: 'password123', minLength: 8 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.CASHIER, required: false })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
