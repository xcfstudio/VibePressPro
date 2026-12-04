import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsInt, IsEnum, IsBoolean, IsArray, MaxLength, IsDateString } from 'class-validator';
import { PaginationDto } from '../../../common/pagination.dto';

export class CreatePostDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(220) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) summary?: string;
  @ApiProperty({ description: 'Tiptap 输出的 HTML 正文' }) @IsString() contentHtml: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contentMd?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() categoryId?: number | null;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() tags?: string[];
  @ApiPropertyOptional() @IsOptional() @IsInt() coverAssetId?: number | null;
  @ApiPropertyOptional({ enum: ['draft', 'published', 'scheduled', 'archived'] })
  @IsOptional() @IsEnum(['draft', 'published', 'scheduled', 'archived']) status?: string;
  @ApiPropertyOptional({ enum: ['public', 'private', 'password'] })
  @IsOptional() @IsEnum(['public', 'private', 'password']) visibility?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() password?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() publishedAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() allowComment?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) seoDescription?: string;
}

export class UpdatePostDto extends CreatePostDto {}

export class QueryPostDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() categoryId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() tagId?: number;
  @ApiPropertyOptional({ enum: ['latest', 'hot', 'top', 'oldest', 'updated', 'published', 'views', 'created', 'id', 'title'] }) @IsOptional() @IsString() sort?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() keyword?: string;
  @ApiPropertyOptional({ enum: ['asc', 'desc'], description: '排序方向，默认 desc（仅 own/list 生效）' }) @IsOptional() @IsString() order?: 'asc' | 'desc';
  @ApiPropertyOptional({ description: '按发布年份筛选' }) @IsOptional() @Type(() => Number) @IsInt() year?: number;
}

export class UnlockDto {
  @ApiProperty() @IsString() password: string;
}