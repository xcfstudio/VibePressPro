import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min, Max } from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ description: '页码，从 1 开始', default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @ApiPropertyOptional({ description: '每页条数，最大 50', default: 10 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  pageSize = 10;
}

export class PaginatedDto<T> {
  @ApiProperty({ isArray: true }) list: T[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}

export function paginate<T>(
  list: T[],
  total: number,
  page: number,
  pageSize: number,
  extras?: Record<string, any>,
): PaginatedDto<T> & Record<string, any> {
  return { list, total, page, pageSize, ...(extras || {}) };
}
