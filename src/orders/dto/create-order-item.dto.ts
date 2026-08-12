import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { trimString } from '../../common/transformers/string.transformers';

export class CreateOrderItemDto {
  @ApiProperty({ example: 'd88d55fc-0c2f-48da-9c18-6732a6378db6' })
  @IsUUID()
  menuId!: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({ example: 'Less ice', required: false })
  @Transform(trimString)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
