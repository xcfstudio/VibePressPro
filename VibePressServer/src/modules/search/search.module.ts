import { Module } from '@nestjs/common';
import { PostModule } from '../post/post.module';
import { SearchController } from './search.controller';

@Module({ imports: [PostModule], controllers: [SearchController] })
export class SearchModule {}
