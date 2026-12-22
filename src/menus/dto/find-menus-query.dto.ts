import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class FindMenusQueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Filter by category ID; omit to show all menus',
    example: 'd88d55fc-0c2f-48da-9c18-6732a6378db6',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
