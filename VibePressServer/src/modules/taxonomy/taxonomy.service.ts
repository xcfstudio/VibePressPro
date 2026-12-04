import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../../entities/category.entity';
import { Tag } from '../../entities/tag.entity';
import { toSlug } from '../../common/content.util';
import { CacheService } from '../../common/redis/cache.service';

@Injectable()
export class TaxonomyService {
  constructor(
    @InjectRepository(Category) private cats: Repository<Category>,
    @InjectRepository(Tag) private tags: Repository<Tag>,
    private cache: CacheService,
  ) {}

  // ---------- Category ----------
  async listCategories() {
    return this.cache.getOrSet('category:tree', this.cache.ttl.long, async () => {
      const all = await this.cats.find({ order: { sort: 'ASC', id: 'ASC' } });
      const map = new Map(all.map((c) => [c.id, { ...c, children: [] as any[] }]));
      const roots: any[] = [];
      for (const c of map.values()) {
        if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.children.push(c);
        else roots.push(c);
      }
      return roots;
    });
  }
  async createCategory(dto: Partial<Category>) {
    dto.slug = dto.slug ? toSlug(dto.slug) : toSlug(dto.name || 'category');
    const saved = await this.cats.save(this.cats.create(dto));
    await this.cache.del('category:tree');
    return saved;
  }
  async updateCategory(id: number, dto: Partial<Category>) {
    const c = await this.cats.findOne({ where: { id } });
    if (!c) throw new NotFoundException('分类不存在');
    if (dto.slug) dto.slug = toSlug(dto.slug);
    Object.assign(c, dto);
    const saved = await this.cats.save(c);
    await this.cache.del('category:tree');
    return saved;
  }
  async removeCategory(id: number) {
    const count = await this.cats.manager.count('post', { where: { categoryId: id } });
    if (count > 0) throw new BadRequestException('该分类下存在文章，无法删除');
    await this.cats.softDelete(id);
    await this.cache.del('category:tree');
    return { success: true };
  }

  // ---------- Tag ----------
  async listTags() {
    return this.cache.getOrSet('tag:list', this.cache.ttl.long, async () => {
      return this.tags.find({ order: { postCount: 'DESC', id: 'ASC' } });
    });
  }
  async createTag(dto: Partial<Tag>) {
    dto.slug = dto.slug ? toSlug(dto.slug) : toSlug(dto.name || 'tag');
    const saved = await this.tags.save(this.tags.create(dto));
    await this.cache.del('tag:list');
    return saved;
  }
  async updateTag(id: number, dto: Partial<Tag>) {
    const t = await this.tags.findOne({ where: { id } });
    if (!t) throw new NotFoundException('标签不存在');
    Object.assign(t, dto);
    const saved = await this.tags.save(t);
    await this.cache.del('tag:list');
    return saved;
  }
  async removeTag(id: number) {
    await this.tags.manager.query('DELETE FROM post_tag WHERE "tagId" = $1', [id]);
    await this.tags.delete(id);
    await this.cache.del('tag:list');
    return { success: true };
  }
}