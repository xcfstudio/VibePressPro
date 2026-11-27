import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PostService } from '../post/post.service';
import { Public } from '../../common/decorators';

@ApiTags('搜索')
@Controller('search')
export class SearchController {
  constructor(private posts: PostService) {}

  @Public() @Get()
  @ApiOperation({ summary: '全文搜索文章' })
  search(@Query('q') q: string, @Query('page') page = 1, @Query('pageSize') pageSize = 10) {
    return this.posts.search(q || '', page, pageSize);
  }
}
