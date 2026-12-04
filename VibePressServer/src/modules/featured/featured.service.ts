import { Injectable, NotFoundException, BadRequestException, OnModuleInit, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Featured } from '../../entities/featured.entity';
import { Post } from '../../entities/post.entity';
import { Role } from '../../entities/role.entity';
import { Permission } from '../../entities/permission.entity';
import { CacheService } from '../../common/redis/cache.service';

const PERM_CODE = 'featured.write';

function publicPost(p: Post): any {
  const cover = (p as any).cover;
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    cover: cover ? { id: cover.id, url: cover.url, thumbnails: cover.thumbnails } : null,
    category: p.category ? { id: p.category.id, name: p.category.name, slug: p.category.slug } : null,
    tags: (p.tags || []).map((t: any) => ({ id: t.id, name: t.name, slug: t.slug })),
    author: (p as any).author
      ? { id: (p as any).author.id, nickname: (p as any).author.nickname, avatar: (p as any).author.avatar?.url || null }
      : null,
    views: p.views,
    likes: p.likes,
    readingMinutes: p.readingMinutes,
    publishedAt: p.publishedAt,
    status: p.status,
  };
}

@Injectable()
export class FeaturedService implements OnModuleInit {
  private readonly logger = new Logger(FeaturedService.name);

  constructor(
    @InjectRepository(Featured) private featured: Repository<Featured>,
    @InjectRepository(Post) private posts: Repository<Post>,
    @InjectRepository(Role) private roles: Repository<Role>,
    @InjectRepository(Permission) private permissions: Repository<Permission>,
    private cache: CacheService,
  ) {}

  async onModuleInit() {
    try {
      let perm = await this.permissions.findOne({ where: { code: PERM_CODE } });
      if (!perm) {
        perm = await this.permissions.save(this.permissions.create({ code: PERM_CODE, description: '管理精选推荐' }));
        this.logger.log(`已自动创建权限点: ${PERM_CODE}`);
      }
      const adminRole = await this.roles.findOne({ where: { code: 'admin' }, relations: ['permissions'] });
      if (adminRole) {
        const has = (adminRole.permissions || []).some((p) => p.code === PERM_CODE);
        if (!has) {
          adminRole.permissions = [...(adminRole.permissions || []), perm];
          await this.roles.save(adminRole);
          this.logger.log(`已为超级管理员授予权限: ${PERM_CODE}`);
        }
      }
    } catch (e) {
      this.logger.warn(`精选权限自动初始化失败（可忽略，稍后可手动执行种子）: ${(e as Error).message}`);
    }
  }

  private buildQuery() {
    return this.featured.createQueryBuilder('f')
      .leftJoinAndSelect('f.post', 'p')
      .leftJoinAndSelect('p.category', 'c')
      .leftJoinAndSelect('p.tags', 'tags')
      .leftJoinAndSelect('p.cover', 'cover')
      .leftJoinAndSelect('p.author', 'author')
      .leftJoinAndSelect('author.avatar', 'aav')
      .orderBy('f.sort', 'ASC')
      .addOrderBy('f.id', 'ASC');
  }

  /** 公开：仅返回已发布的精选文章 */
  async list() {
    return this.cache.getOrSet('featured:list', this.cache.ttl.long, async () => {
      const rows = await this.buildQuery().getMany();
      return rows
        .filter((r) => r.post && r.post.status === 'published' && r.post.visibility === 'public' && !(r.post as any).deletedAt)
        .map((r) => ({
          id: r.id,
          postId: r.postId,
          sort: r.sort,
          label: r.label,
          note: r.note,
          post: publicPost(r.post),
        }));
    });
  }

  /** 管理端：返回全部精选（含未发布），用于排序与移除 */
  async adminList() {
    const rows = await this.buildQuery().getMany();
    return rows.map((r) => ({
      id: r.id,
      postId: r.postId,
      sort: r.sort,
      label: r.label,
      note: r.note,
      createdAt: r.createdAt,
      post: r.post
        ? {
            id: r.post.id,
            title: r.post.title,
            slug: r.post.slug,
            status: r.post.status,
            views: r.post.views,
            publishedAt: r.post.publishedAt,
            cover: (r.post as any).cover?.url || null,
          }
        : null,
    }));
  }

  async add(dto: { postId: number; label?: string; note?: string }) {
    const post = await this.posts.findOne({ where: { id: dto.postId } });
    if (!post) throw new NotFoundException('文章不存在');
    const exists = await this.featured.findOne({ where: { postId: dto.postId } });
    if (exists) throw new BadRequestException('该文章已在精选列表中');
    const max = await this.featured.createQueryBuilder('f').select('COALESCE(MAX(f.sort), -1)', 'm').getRawOne();
    const item = this.featured.create({
      postId: dto.postId,
      label: dto.label || '',
      note: dto.note || '',
      sort: (Number(max?.m) || -1) + 1,
    });
    const saved = await this.featured.save(item);
    await this.cache.del('featured:list');
    return saved;
  }

  async update(id: number, dto: { label?: string; note?: string; sort?: number }) {
    const item = await this.featured.findOne({ where: { id } });
    if (!item) throw new NotFoundException('精选项不存在');
    if (dto.label !== undefined) item.label = dto.label;
    if (dto.note !== undefined) item.note = dto.note;
    if (dto.sort !== undefined) item.sort = dto.sort;
    const saved = await this.featured.save(item);
    await this.cache.del('featured:list');
    return saved;
  }

  async remove(id: number) {
    const item = await this.featured.findOne({ where: { id } });
    if (!item) throw new NotFoundException('精选项不存在');
    await this.featured.remove(item);
    await this.cache.del('featured:list');
    return { success: true };
  }

  async reorder(ids: number[]) {
    await this.featured.query('BEGIN');
    try {
      for (let i = 0; i < ids.length; i++) {
        await this.featured.update(ids[i], { sort: i });
      }
      await this.featured.query('COMMIT');
    } catch (e) {
      await this.featured.query('ROLLBACK');
      throw e;
    }
    await this.cache.del('featured:list');
    return { success: true };
  }
}