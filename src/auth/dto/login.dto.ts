import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { trimLowercaseString } from '../../common/transformers/string.transformers';

export class LoginDto {
  @ApiProperty({ example: 'admin@sapapagi.test' })
  @Transform(trimLowercaseString)
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'password123', minLength: 8 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password!: string;
}
