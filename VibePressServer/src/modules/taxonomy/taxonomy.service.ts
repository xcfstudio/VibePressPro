import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../../entities/category.entity';
import { Tag } from '../../entities/tag.entity';
import { toSlug } from '../../common/content.util';

@Injectable()
export class TaxonomyService {
  constructor(
    @InjectRepository(Category) private cats: Repository<Category>,
    @InjectRepository(Tag) private tags: Repository<Tag>,
  ) {}

  // ---------- Category ----------
  async listCategories() {
    const all = await this.cats.find({ order: { sort: 'ASC', id: 'ASC' } });
    const map = new Map(all.map((c) => [c.id, { ...c, children: [] as any[] }]));
    const roots: any[] = [];
    for (const c of map.values()) {
      if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.children.push(c);
      else roots.push(c);
    }
    return roots;
  }
  async createCategory(dto: Partial<Category>) {
    dto.slug = dto.slug ? toSlug(dto.slug) : toSlug(dto.name || 'category');
    return this.cats.save(this.cats.create(dto));
  }
  async updateCategory(id: number, dto: Partial<Category>) {
    const c = await this.cats.findOne({ where: { id } });
    if (!c) throw new NotFoundException('分类不存在');
    if (dto.slug) dto.slug = toSlug(dto.slug);
    Object.assign(c, dto);
    return this.cats.save(c);
  }
  async removeCategory(id: number) {
    const count = await this.cats.manager.count('post', { where: { categoryId: id } });
    if (count > 0) throw new BadRequestException('该分类下存在文章，无法删除');
    await this.cats.softDelete(id);
    return { success: true };
  }

  // ---------- Tag ----------
  async listTags() {
    return this.tags.find({ order: { postCount: 'DESC', id: 'ASC' } });
  }
  async createTag(dto: Partial<Tag>) {
    dto.slug = dto.slug ? toSlug(dto.slug) : toSlug(dto.name || 'tag');
    return this.tags.save(this.tags.create(dto));
  }
  async updateTag(id: number, dto: Partial<Tag>) {
    const t = await this.tags.findOne({ where: { id } });
    if (!t) throw new NotFoundException('标签不存在');
    Object.assign(t, dto);
    return this.tags.save(t);
  }
  async removeTag(id: number) {
    await this.tags.manager.query('DELETE FROM post_tag WHERE "tagId" = $1', [id]);
    await this.tags.delete(id);
    return { success: true };
  }
}
