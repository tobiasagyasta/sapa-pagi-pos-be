import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateSettingsDto {
  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  taxEnabled?: boolean;

  @ApiProperty({ example: 11, required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  taxPercentage?: number;
}
