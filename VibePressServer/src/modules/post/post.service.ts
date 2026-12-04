import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { createHmac } from 'crypto';
import { Post } from '../../entities/post.entity';
import { Tag } from '../../entities/tag.entity';
import { Category } from '../../entities/category.entity';
import { User } from '../../entities/user.entity';
import { Asset } from '../../entities/asset.entity';
import { CreatePostDto, QueryPostDto, UpdatePostDto } from './dto/post.dto';
import { sanitizeHtmlContent, htmlToMarkdown, markdownToHtml, countWords, readingMinutes, toSlug, toPostSlug, randomSlug } from '../../common/content.util';
import { paginate } from '../../common/pagination.dto';
import { AppConfig } from '../../config/app.config';
import { CacheService } from '../../common/redis/cache.service';

@Injectable()
export class PostService {
  constructor(
    @InjectRepository(Post) private posts: Repository<Post>,
    @InjectRepository(Tag) private tags: Repository<Tag>,
    @InjectRepository(Category) private categories: Repository<Category>,
    private ds: DataSource,
    private config: AppConfig,
    private cache: CacheService,
  ) {}

  /** 文章相关缓存失效：清列表/年份/精选，以及指定文章的详情缓存（按 id 与 slug） */
  private async invalidatePostCaches(post?: { id: number; slug?: string | null }) {
    const tasks: Promise<any>[] = [
      this.cache.delByPrefix('post:list:'),
      this.cache.del('post:years'),
      this.cache.del('featured:list'),
      this.cache.del('feed:rss'),
    ];
    if (post) {
      tasks.push(this.cache.del(`post:detail:${post.id}`));
      if (post.slug) tasks.push(this.cache.del(`post:detail:${post.slug}`));
    }
    await Promise.all(tasks);
  }

  private async resolveTags(names: string[] = []): Promise<Tag[]> {
    const result: Tag[] = [];
    for (const name of names) {
      let tag = await this.tags.findOne({ where: { name } });
      if (!tag) {
        tag = await this.tags.save(this.tags.create({ name, slug: toSlug(name) }));
      }
      result.push(tag);
    }
    return result;
  }

  convert(body: { html?: string; md?: string }) {
    const html = body.html ?? '';
    const md = body.md ?? '';
    return {
      html: md ? sanitizeHtmlContent(markdownToHtml(md)) : html,
      md: html ? htmlToMarkdown(html) : md,
    };
  }

  private async prepare(dto: CreatePostDto, authorId: number, existing?: Post) {
    const rawHtml = dto.contentHtml ?? '';
    const contentMd = dto.contentMd ?? htmlToMarkdown(rawHtml);
    const contentHtml = sanitizeHtmlContent(rawHtml || markdownToHtml(contentMd));
    const wordCount = countWords(contentMd.replace(/[#*`>\[\]()!-]/g, ' '));
    const post = existing || this.posts.create({ authorId });
    post.title = dto.title ?? existing?.title ?? '';
    post.slug = dto.slug ? toPostSlug(dto.slug) : (existing?.slug || randomSlug());
    post.summary = dto.summary ?? existing?.summary ?? contentMd.replace(/[#*`>\n]/g, ' ').slice(0, 160);
    post.contentHtml = contentHtml;
    post.contentMd = contentMd;
    post.wordCount = wordCount;
    post.readingMinutes = readingMinutes(wordCount);
    post.seoTitle = dto.seoTitle ?? existing?.seoTitle ?? '';
    post.seoDescription = dto.seoDescription ?? existing?.seoDescription ?? '';
    post.allowComment = dto.allowComment ?? existing?.allowComment ?? true;
    const newCoverId = dto.coverAssetId !== undefined ? dto.coverAssetId : existing?.coverAssetId ?? null;
    post.coverAssetId = newCoverId;
    post.cover = newCoverId ? ({ id: newCoverId } as Asset) : null;
    const newCategoryId = dto.categoryId !== undefined ? dto.categoryId : existing?.categoryId ?? null;
    post.categoryId = newCategoryId;
    post.category = newCategoryId ? ({ id: newCategoryId } as Category) : null;
    post.visibility = (dto.visibility as any) ?? existing?.visibility ?? 'public';

    if (dto.tags) post.tags = await this.resolveTags(dto.tags);
    if (dto.password !== undefined && dto.password) {
      post.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    const newStatus = (dto.status as any) ?? existing?.status;
    if (newStatus === 'published' && (!post.publishedAt || !existing)) post.publishedAt = new Date();
    post.status = newStatus ?? 'draft';
    if (dto.publishedAt) {
      post.publishedAt = new Date(dto.publishedAt);
      if (post.status === 'draft') post.status = 'scheduled';
    }
    return post;
  }

  async create(dto: CreatePostDto, authorId: number) {
    // slug 唯一性兜底：未填写则生成纯数字随机 slug，填写则剔除中文后使用
    let slug = dto.slug ? toPostSlug(dto.slug) : randomSlug();
    let unique = slug;
    let i = 1;
    while (await this.posts.findOne({ where: { slug: unique } })) unique = `${slug}-${i++}`;
    const post = await this.prepare({ ...dto, slug: unique }, authorId);
    post.slug = unique;
    const saved = await this.posts.save(post);
    await this.invalidatePostCaches({ id: saved.id, slug: saved.slug });
    return saved;
  }

  async update(id: number, dto: UpdatePostDto, user: User) {
    const post = await this.posts.findOne({ where: { id } });
    if (!post) throw new NotFoundException('文章不存在');
    this.assertOwnership(post, user);
    const updated = await this.prepare(dto, post.authorId, post);
    // 校验 slug 冲突
    if (updated.slug !== post.slug) {
      const dup = await this.posts.findOne({ where: { slug: updated.slug } });
      if (dup && dup.id !== id) updated.slug = `${updated.slug}-${Date.now()}`;
    }
    const oldSlug = post.slug;
    const saved = await this.posts.save(updated);
    await this.invalidatePostCaches({ id, slug: saved.slug });
    if (oldSlug && oldSlug !== saved.slug) await this.cache.del(`post:detail:${oldSlug}`);
    return saved;
  }

  private assertOwnership(post: Post, user: User) {
    if (user.permissions.includes('*') || user.permissions.includes('post.update:any')) return;
    if (post.authorId !== user.id) throw new ForbiddenException('只能操作自己的文章');
  }

  async remove(id: number, user: User) {
    const post = await this.posts.findOne({ where: { id } });
    if (!post) throw new NotFoundException('文章不存在');
    this.assertOwnership(post, user);
    await this.posts.softRemove(post);
    await this.invalidatePostCaches({ id, slug: post.slug });
    return { success: true };
  }

  async findPublic(query: QueryPostDto) {
    const key = `post:list:${CacheService.hash(query)}`;
    return this.cache.getOrSet(key, this.cache.ttl.medium, async () => {
      const qb = this.posts.createQueryBuilder('p')
        .leftJoinAndSelect('p.category', 'c')
        .leftJoinAndSelect('p.tags', 'tags')
        .leftJoinAndSelect('p.cover', 'cover')
        .leftJoinAndSelect('p.author', 'author')
        .where('p.status = :status AND p.visibility = :visibility AND p.deletedAt IS NULL',
          { status: 'published', visibility: 'public' });
      if (query.categoryId) qb.andWhere('p.categoryId = :categoryId', { categoryId: query.categoryId });
      if (query.tagId) qb.andWhere('EXISTS (SELECT 1 FROM post_tag pt WHERE pt."postId" = p.id AND pt."tagId" = :tagId)', { tagId: query.tagId });
      if (query.keyword) qb.andWhere('(p.title ILIKE :kw OR p.summary ILIKE :kw)', { kw: `%${query.keyword}%` });
      if (query.year) qb.andWhere('EXTRACT(YEAR FROM p.publishedAt) = :year', { year: query.year });
      if (query.sort === 'hot') qb.orderBy('p.views', 'DESC');
      else if (query.sort === 'top') qb.orderBy('p.isTop', 'DESC').addOrderBy('p.publishedAt', 'DESC');
      else if (query.sort === 'oldest') qb.orderBy('p.publishedAt', 'ASC');
      else qb.orderBy('p.publishedAt', 'DESC');
      qb.skip((query.page - 1) * query.pageSize).take(query.pageSize);
      const [list, total] = await qb.getManyAndCount();
      return paginate(this.stripSensitive(list), total, query.page, query.pageSize);
    });
  }

  /** 返回存在已发布公开文章的年份列表（降序），供归档页年份筛选使用 */
  async getYears() {
    return this.cache.getOrSet('post:years', this.cache.ttl.long, async () => {
      const rows = await this.posts.createQueryBuilder('p')
        .select('EXTRACT(YEAR FROM p.publishedAt)', 'year')
        .where('p.status = :status AND p.visibility = :visibility AND p.deletedAt IS NULL',
          { status: 'published', visibility: 'public' })
        .andWhere('p.publishedAt IS NOT NULL')
        .groupBy('year')
        .orderBy('year', 'DESC')
        .getRawMany<{ year: string }>();
      return rows.map((r) => Number(r.year));
    });
  }

  async findOwn(query: QueryPostDto, user: User) {
    const qb = this.posts.createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c')
      .leftJoinAndSelect('p.tags', 'tags')
      .leftJoinAndSelect('p.cover', 'cover')
      .where('p.deletedAt IS NULL');
    if (!user.permissions.includes('*')) qb.andWhere('p.authorId = :authorId', { authorId: user.id });
    if (query.categoryId) qb.andWhere('p.categoryId = :categoryId', { categoryId: query.categoryId });
    if (query.keyword) qb.andWhere('(p.title ILIKE :kw OR p.summary ILIKE :kw)', { kw: `%${query.keyword}%` });
    const dir: 'ASC' | 'DESC' = query.order === 'asc' ? 'ASC' : 'DESC';
    switch (query.sort) {
      case 'published':
        qb.orderBy('p.publishedAt', dir); break;
      case 'views': case 'hot':
        qb.orderBy('p.views', dir); break;
      case 'top':
        qb.orderBy('p.isTop', dir).addOrderBy('p.publishedAt', 'DESC'); break;
      case 'id':
        qb.orderBy('p.id', dir); break;
      case 'title':
        qb.orderBy('p.title', dir); break;
      case 'created':
        qb.orderBy('p.createdAt', dir); break;
      case 'updated':
      default:
        qb.orderBy('p.updatedAt', dir); break;
    }
    qb.skip((query.page - 1) * query.pageSize).take(query.pageSize);
    const [list, total] = await qb.getManyAndCount();
    return paginate(list, total, query.page, query.pageSize);
  }

  /** 按文章 ID 批量取标题（仅查 id + title 两列，不排除软删除，用于日志等场景反查） */
  async getTitlesByIds(ids: number[]): Promise<Record<number, string>> {
    const unique = [...new Set((ids || []).map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0))];
    if (!unique.length) return {};
    const rows = await this.posts.createQueryBuilder('p')
      .select(['p.id', 'p.title'])
      .where('p.id IN (:...ids)', { ids: unique })
      .getMany();
    const map: Record<number, string> = {};
    for (const r of rows) map[r.id] = r.title;
    return map;
  }

  private stripSensitive(list: Post[]) {
    return list.map((p) => {
      const { passwordHash, ...rest } = p as any;
      return rest;
    });
  }

  async findOne(idOrSlug: string | number, user?: User, unlockToken?: string) {
    const raw = String(idOrSlug);
    const cacheable = !user && !unlockToken;
    const cacheKey = `post:detail:${raw}`;

    if (cacheable) {
      const cached = await this.cache.getJSON<any>(cacheKey);
      if (cached !== null) return cached;
    }

    const isNum = /^\d+$/.test(raw);
    const qb = this.posts.createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c')
      .leftJoinAndSelect('p.tags', 'tags')
      .leftJoinAndSelect('p.cover', 'cover')
      .leftJoinAndSelect('p.author', 'author')
      .addSelect('p.passwordHash')
      .where('p.deletedAt IS NULL');
    if (isNum) qb.andWhere('p.id = :id', { id: Number(raw) });
    else qb.andWhere('p.slug = :slug', { slug: raw });
    const post = await qb.getOne();
    if (!post) throw new NotFoundException('文章不存在');

    const isAdmin = user && (user.permissions.includes('*') || user.permissions.includes('post.update:any'));
    const isAuthor = user && post.authorId === user.id;

    if (post.status === 'draft' || post.status === 'scheduled' || post.status === 'archived') {
      if (!isAdmin && !isAuthor) throw new NotFoundException('文章不存在');
    }
    if (post.visibility !== 'public' && !isAdmin && !isAuthor) {
      if (post.visibility === 'password' && this.verifyUnlockToken(post.id, unlockToken)) {
        // 解锁成功，返回完整内容
      } else {
        throw new ForbiddenException('ARTICLE_LOCKED');
      }
    }
    const { passwordHash, ...result } = post as any;

    if (cacheable && post.status === 'published' && post.visibility === 'public') {
      await this.cache.setJSON(cacheKey, result, this.cache.ttl.medium);
    }
    return result;
  }

  private verifyUnlockToken(postId: number, token?: string): boolean {
    if (!token) return false;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return false;
    const secret = this.config.jwt.accessSecret;
    const expectedSig = createHmac('sha256', secret).update(payload).digest('base64url');
    if (sig !== expectedSig) return false;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
      if (data.postId !== postId) return false;
      if (data.exp < Date.now()) return false;
      return true;
    } catch {
      return false;
    }
  }

  async unlock(id: number, password: string) {
    const post = await this.posts.createQueryBuilder('p')
      .addSelect('p.passwordHash').where('p.id = :id', { id }).getOne();
    if (!post) throw new NotFoundException('文章不存在');
    if (post.visibility !== 'password' || !post.passwordHash) throw new BadRequestException('该文章未设置访问密码');
    if (!(await bcrypt.compare(password, post.passwordHash))) throw new BadRequestException('访问密码错误');
    const secret = this.config.jwt.accessSecret;
    const payload = Buffer.from(JSON.stringify({ postId: id, exp: Date.now() + 30 * 60 * 1000 })).toString('base64url');
    const sig = createHmac('sha256', secret).update(payload).digest('base64url');
    return { token: `${payload}.${sig}`, expiresIn: 1800 };
  }

  async top(id: number, isTop: boolean) {
    const post = await this.posts.findOne({ where: { id } });
    if (!post) throw new NotFoundException('文章不存在');
    post.isTop = isTop;
    await this.posts.save(post);
    await this.invalidatePostCaches({ id, slug: post.slug });
    return { success: true, isTop };
  }

  async schedule(id: number, publishedAt: string, user: User) {
    const post = await this.posts.findOne({ where: { id } });
    if (!post) throw new NotFoundException('文章不存在');
    this.assertOwnership(post, user);
    post.publishedAt = new Date(publishedAt);
    post.status = 'scheduled';
    await this.posts.save(post);
    await this.invalidatePostCaches({ id, slug: post.slug });
    return { success: true, publishedAt: post.publishedAt };
  }

  /** 供定时任务调用：到达发布时间的 scheduled 文章改为 published */
  async publishDue(): Promise<number> {
    const due = await this.posts.find({
      where: { status: 'scheduled' },
    });
    let count = 0;
    for (const post of due) {
      if (post.publishedAt && post.publishedAt <= new Date()) {
        post.status = 'published';
        await this.posts.save(post);
        count++;
      }
    }
    if (count > 0) {
      await this.cache.delByPrefix('post:list:');
      await this.cache.del('post:years');
      await this.cache.del('featured:list');
    }
    return count;
  }

  async recountCategoryTags() {
    // 维护分类/标签文章计数
    await this.ds.query(`
      UPDATE category c SET "postCount" = (
        SELECT COUNT(*) FROM post p WHERE p."categoryId" = c.id AND p.status='published' AND p."deletedAt" IS NULL
      )
    `);
    await this.ds.query(`
      UPDATE tag t SET "postCount" = (
        SELECT COUNT(*) FROM post_tag pt JOIN post p ON p.id = pt."postId"
        WHERE pt."tagId" = t.id AND p.status='published' AND p."deletedAt" IS NULL
      )
    `);
    await this.cache.del('category:tree');
    await this.cache.del('tag:list');
  }

  async search(q: string, page = 1, pageSize = 10) {
    const qb = this.posts.createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c')
      .select(['p.id','p.title','p.slug','p.summary','p.contentHtml','p.publishedAt','p.views','c.name'])
      .where(`p.status='published' AND p.visibility='public' AND p.deletedAt IS NULL
        AND (p.title ILIKE :q OR p.summary ILIKE :q OR p."contentMd" ILIKE :q
          OR EXISTS (SELECT 1 FROM post_tag pt JOIN tag t ON t.id = pt."tagId"
            WHERE pt."postId" = p.id AND (t.name ILIKE :q OR t.slug ILIKE :q)))`, { q: `%${q}%` })
      .orderBy('p.publishedAt', 'DESC')
      .skip((page - 1) * pageSize).take(pageSize);
    const [list, total] = await qb.getManyAndCount();
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    const highlight = list.map((p) => ({
      postId: p.id,
      field: 'title',
      fragments: [p.title.replace(re, `<mark>${q}</mark>`)],
    }));
    return paginate(list, total, page, pageSize, { highlight });
  }
}