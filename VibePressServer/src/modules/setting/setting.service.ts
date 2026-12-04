import { Injectable, NotFoundException, OnModuleInit, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Setting } from '../../entities/setting.entity';
import { CacheService } from '../../common/redis/cache.service';

const PUBLIC_KEYS = new Set([
  'site.name', 'site.description', 'site.url', 'site.icp', 'site.social',
  'site.authorName', 'site.authorAvatar', 'site.authorBio', 'site.authorSocial',
  'site.themeDefault', 'site.themeColor', 'site.navMenu', 'site.headExtra',
  'post.pageSize', 'comment.requireLogin', 'user.allowRegister',
  'message.enabled',
  'admin.loginBg',
  'banner.interval',
]);

const PUBLIC_DEFAULT_SETTINGS: Array<{ key: string; value: any; group: string }> = [
  { key: 'site.themeColor', value: '#6366f1', group: 'site' },
  { key: 'site.navMenu', value: [], group: 'site' },
  { key: 'site.headExtra', value: '', group: 'site' },
  { key: 'message.enabled', value: true, group: 'message' },
  { key: 'admin.loginBg', value: '', group: 'admin' },
  { key: 'banner.interval', value: 5000, group: 'banner' },
];

const DEFAULT_AI_PROMPTS: Record<string, string> = {
  postSummary: '你是一名中文博客编辑。请为以下文章生成一段 80 到 120 字的摘要，语言简洁、概括全文主旨，只输出摘要正文，不要任何解释或前缀。\n标题：{{title}}\n正文：{{content}}',
  seoTitle: '请为以下文章生成一个不超过 30 个字符的 SEO 标题，要吸引点击且包含核心关键词，只输出标题文本。\n标题：{{title}}\n正文：{{content}}',
  seoDescription: '请为以下文章生成一段 50 到 120 字的 SEO 描述，概括内容并引导点击，只输出描述文本。\n标题：{{title}}\n正文：{{content}}',
  commentModerate: '你是一名严格的内容审核员。请判断下面这条评论是否应该通过审核。通过的条件：不含违规、违法、广告、垃圾、辱骂、色情、政治敏感内容，且不是无意义灌水。\n请只输出一个 JSON 对象，不要输出任何解释、Markdown 代码块或前缀，格式严格为：{"approved":true,"reason":""}\n评论内容：{{comment}}',
  postWrite: '你是一名资深中文博客作者。请根据用户的要求撰写一篇完整的 Markdown 格式文章，结构清晰、层次分明，合理使用标题、列表、代码块等 Markdown 语法。只输出 Markdown 正文，不要任何解释。\n用户要求：{{prompt}}',
  postPolish: '你是一名文字润色专家。请润色下面的 Markdown 文章，使其表达更流畅、更专业，纠正错别字和语病，保持原意与 Markdown 格式不变。只输出润色后的完整 Markdown，不要任何解释。\n原文：\n{{content}}\n额外要求：{{instruction}}',
};

const PRIVATE_DEFAULT_SETTINGS: Array<{ key: string; value: any; group: string }> = [
  { key: 'ai.enabled', value: false, group: 'ai' },
  { key: 'ai.provider', value: '', group: 'ai' },
  { key: 'ai.baseUrl', value: 'https://api.openai.com/v1', group: 'ai' },
  { key: 'ai.apiKey', value: '', group: 'ai' },
  { key: 'ai.model', value: '', group: 'ai' },
  { key: 'ai.timeout', value: 30000, group: 'ai' },
  { key: 'ai.temperature', value: 0.3, group: 'ai' },
  { key: 'ai.allowThink', value: false, group: 'ai' },
  { key: 'ai.prompts', value: DEFAULT_AI_PROMPTS, group: 'ai' },
  { key: 'comment.aiModerate', value: false, group: 'comment' },
  { key: 'comment.aiFailAction', value: 'pending', group: 'comment' },
  { key: 'message.aiModerate', value: false, group: 'message' },
];

@Injectable()
export class SettingService implements OnModuleInit {
  private logger = new Logger('SettingService');
  constructor(
    @InjectRepository(Setting) private repo: Repository<Setting>,
    private cache: CacheService,
  ) {}

  async onModuleInit() {
    for (const def of PUBLIC_DEFAULT_SETTINGS) {
      const exists = await this.repo.findOne({ where: { key: def.key } });
      if (!exists) {
        await this.repo.save(this.repo.create({ ...def, isPublic: true }));
        this.logger.log(`已预置公开配置项: ${def.key}`);
      }
    }
    for (const def of PRIVATE_DEFAULT_SETTINGS) {
      const exists = await this.repo.findOne({ where: { key: def.key } });
      if (!exists) {
        await this.repo.save(this.repo.create({ ...def, isPublic: false }));
        this.logger.log(`已预置配置项: ${def.key}`);
      }
    }
    await this.repo.update({ key: In([...PUBLIC_KEYS]), isPublic: false }, { isPublic: true });
  }

  async getPublic(): Promise<Record<string, any>> {
    return this.cache.getOrSet('setting:public', this.cache.ttl.long, async () => {
      const list = await this.repo.find({ where: [{ isPublic: true }, { key: In([...PUBLIC_KEYS]) }] });
      const obj: Record<string, any> = {};
      for (const s of list) obj[s.key] = s.value;
      return obj;
    });
  }

  async getAll() { return this.repo.find({ order: { key: 'ASC' } }); }

  async update(items: Array<{ key: string; value: any }>) {
    if (!items.length) return { success: true, count: 0 };
    const keys = items.map(i => i.key);
    const existing = await this.repo.find({ where: { key: In(keys) } });
    const map = new Map(existing.map(s => [s.key, s]));
    const toSave: Setting[] = [];
    for (const item of items) {
      let s = map.get(item.key);
      if (!s) s = this.repo.create({ key: item.key, value: item.value, isPublic: PUBLIC_KEYS.has(item.key) });
      else s.value = item.value;
      toSave.push(s);
    }
    await this.repo.save(toSave);
    await this.cache.del('setting:public');
    if (keys.includes('site.name') || keys.includes('site.url')) await this.cache.del('feed:rss');
    return { success: true, count: items.length };
  }

  async get(key: string, fallback: any = null) {
    const s = await this.repo.findOne({ where: { key } });
    return s ? s.value : fallback;
  }

  async resetAiPrompts() {
    await this.update([{ key: 'ai.prompts', value: DEFAULT_AI_PROMPTS }]);
    return DEFAULT_AI_PROMPTS;
  }
}