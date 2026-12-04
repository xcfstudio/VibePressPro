import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import { join } from 'path';

config({ path: join(process.cwd(), `.env.${process.env.NODE_ENV || 'development'}`) });

const entities = [__dirname, '/../entities/*.entity{.ts,.js}'];

const allPermissions = [
  ['post.create', '创建文章'], ['post.update:own', '修改自己文章'], ['post.update:any', '修改任意文章'],
  ['post.delete:any', '删除文章'], ['post.top', '置顶文章'], ['post.schedule', '定时发布'],
  ['category.write', '管理分类'], ['tag.write', '管理标签'], ['comment.review', '审核评论'],
  ['asset.upload', '上传资源'], ['setting.read', '查看配置'], ['setting.write', '修改配置'],
  ['user.manage', '管理用户与角色'], ['stat.read', '查看统计'], ['link.write', '管理友链'],
  ['page.read', '查看单页'], ['page.write', '管理单页'], ['admin.tools', '运维工具'],
  ['cache.manage', '管理缓存'],
  ['banner.write', '管理轮播图'],
  ['featured.write', '管理精选推荐'],
  ['message.review', '审核留言'],
  ['*', '超级管理员（全部权限）'],
];

const defaultSettings: Array<[string, any, string, boolean]> = [
  ['site.name', 'VibePressPro', 'site', true],
  ['site.description', '一个现代化的博客', 'site', true],
  ['site.url', 'http://localhost:3000', 'site', true],
  ['site.icp', '', 'site', true],
  ['site.social', {}, 'site', true],
  ['site.authorName', '', 'site', true],
  ['site.authorAvatar', '', 'site', true],
  ['site.authorBio', '', 'site', true],
  ['site.authorSocial', [], 'site', true],
  ['site.themeDefault', 'system', 'site', true],
  ['site.themeColor', '#6366f1', 'site', true],
  ['site.navMenu', [], 'site', true],
  ['post.pageSize', 10, 'post', true],
  ['comment.requireLogin', true, 'comment', true],
  ['comment.autoApprove', false, 'comment', false],
  ['comment.sensitiveFilter', true, 'comment', false],
  ['user.allowRegister', false, 'user', true],
  ['message.autoApprove', true, 'message', false],
  ['security.totpEnabled', false, 'security', false],
  ['security.totpSecret', '', 'security', false],
  ['security.totpUserId', 0, 'security', false],
  ['ai.enabled', false, 'ai', false],
  ['ai.provider', '', 'ai', false],
  ['ai.baseUrl', 'https://api.openai.com/v1', 'ai', false],
  ['ai.apiKey', '', 'ai', false],
  ['ai.model', '', 'ai', false],
  ['ai.timeout', 30000, 'ai', false],
  ['ai.temperature', 0.3, 'ai', false],
  ['ai.allowThink', false, 'ai', false],
  ['ai.prompts', {
    postSummary: '你是一名中文博客编辑。请为以下文章生成一段 80 到 120 字的摘要，语言简洁、概括全文主旨，只输出摘要正文，不要任何解释或前缀。\n标题：{{title}}\n正文：{{content}}',
    seoTitle: '请为以下文章生成一个不超过 30 个字符的 SEO 标题，要吸引点击且包含核心关键词，只输出标题文本。\n标题：{{title}}\n正文：{{content}}',
    seoDescription: '请为以下文章生成一段 50 到 120 字的 SEO 描述，概括内容并引导点击，只输出描述文本。\n标题：{{title}}\n正文：{{content}}',
    commentModerate: '你是一名严格的内容审核员。请判断下面这条评论是否应该通过审核。通过的条件：不含违规、违法、广告、垃圾、辱骂、色情、政治敏感内容，且不是无意义灌水。\n请只输出一个 JSON 对象，不要输出任何解释、Markdown 代码块或前缀，格式严格为：{"approved":true,"reason":""}\n评论内容：{{comment}}',
    postWrite: '你是一名资深中文博客作者。请根据用户的要求撰写一篇完整的 Markdown 格式文章，结构清晰、层次分明，合理使用标题、列表、代码块等 Markdown 语法。只输出 Markdown 正文，不要任何解释。\n用户要求：{{prompt}}',
    postPolish: '你是一名文字润色专家。请润色下面的 Markdown 文章，使其表达更流畅、更专业，纠正错别字和语病，保持原意与 Markdown 格式不变。只输出润色后的完整 Markdown，不要任何解释。\n原文：\n{{content}}\n额外要求：{{instruction}}',
  }, 'ai', false],
  ['comment.aiModerate', false, 'comment', false],
  ['comment.aiFailAction', 'pending', 'comment', false],
  ['message.aiModerate', false, 'message', false],
];

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: Number(process.env.DATABASE_PORT || 5432),
    username: process.env.DATABASE_USER || 'dev',
    password: process.env.DATABASE_PASSWORD || '',
    database: process.env.DATABASE_NAME || 'vibepress_dev',
    synchronize: true,
    logging: false,
    entities: [join(__dirname, '../entities/**/*.entity{.ts,.js}')],
  });
  await ds.initialize();
  console.log('数据库连接成功，开始写入种子数据...');

  const permRepo = ds.getRepository('permission');
  const roleRepo = ds.getRepository('role');
  const userRepo = ds.getRepository('user');
  const settingRepo = ds.getRepository('setting');
  const wordRepo = ds.getRepository('sensitive_word');

  // 权限点（幂等）
  for (const [code, description] of allPermissions) {
    const exists = await permRepo.findOne({ where: { code } });
    if (!exists) await permRepo.save(permRepo.create({ code, description }));
  }
  const allPerms = await permRepo.find();

  // 角色
  const adminRole = await ensureRole(roleRepo, permRepo, 'admin', '超级管理员', '拥有全部权限', allPerms.map((p: any) => p.id));
  const authorRole = await ensureRole(roleRepo, permRepo, 'author', '作者', '可创作内容',
    allPerms.filter((p: any) => ['post.create','post.update:own','post.schedule','tag.write','asset.upload'].includes(p.code)).map((p: any) => p.id));
  await ensureRole(roleRepo, permRepo, 'visitor', '注册访客', '普通注册用户', []);

  // 管理员账号
  const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || '123456';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@vibepress.local';
  let admin = await userRepo.findOne({ where: { username: adminUsername } });
  if (!admin) {
    admin = userRepo.create({
      username: adminUsername,
      email: adminEmail,
      nickname: '站点管理员',
      passwordHash: await bcrypt.hash(adminPassword, 10),
      status: 'active',
      roles: [adminRole],
    });
    await userRepo.save(admin);
    console.log(`已创建管理员账号: ${adminUsername}`);
  } else {
    // 已存在则确保绑定 admin 角色（不覆盖密码，避免重置用户修改）
    admin.roles = [adminRole];
    await userRepo.save(admin);
    console.log(`管理员账号已存在: ${adminUsername}（保留原密码）`);
  }

  // 配置
  for (const [key, value, group, isPublic] of defaultSettings) {
    const exists = await settingRepo.findOne({ where: { key } });
    if (!exists) await settingRepo.save(settingRepo.create({ key, value, group, isPublic }));
  }

  // 敏感词示例
  for (const word of ['垃圾', '广告']) {
    const exists = await wordRepo.findOne({ where: { word } });
    if (!exists) await wordRepo.save(wordRepo.create({ word, level: 1 }));
  }

  // 友链分组与示例友链
  const groupRepo = ds.getRepository('link_group');
  const linkRepo = ds.getRepository('link');
  const existingGroups = await groupRepo.count();
  if (existingGroups === 0) {
    const devGroup = await groupRepo.save(groupRepo.create({ name: '开发资源', sort: 0 }));
    const communityGroup = await groupRepo.save(groupRepo.create({ name: '技术社区', sort: 1 }));
    const frameworkGroup = await groupRepo.save(groupRepo.create({ name: '开源框架', sort: 2 }));
    const devLinks = [
      { name: 'Github', url: 'https://github.com', sort: 0 },
      { name: 'Gitee', url: 'https://gitee.com', sort: 1 },
      { name: 'MDN', url: 'https://developer.mozilla.org', sort: 2 },
      { name: '菜鸟教程', url: 'https://www.runoob.com', sort: 3 },
    ];
    const communityLinks = [
      { name: 'StackOverFlow', url: 'https://stackoverflow.com', sort: 0 },
      { name: '稀土掘金', url: 'https://juejin.cn', sort: 1 },
      { name: '博客园', url: 'https://www.cnblogs.com', sort: 2 },
      { name: '思否社区', url: 'https://segmentfault.com', sort: 3 },
    ];
    const frameworkLinks = [
      { name: 'Vue', url: 'https://vuejs.org', sort: 0 },
      { name: 'Nest.js', url: 'https://nestjs.com', sort: 1 },
      { name: 'ElementPlus', url: 'https://element-plus.org', sort: 2 },
      { name: 'TypeORM', url: 'https://typeorm.io', sort: 3 },
    ];
    for (const l of devLinks) await linkRepo.save(linkRepo.create({ ...l, groupId: devGroup.id, isActive: true }));
    for (const l of communityLinks) await linkRepo.save(linkRepo.create({ ...l, groupId: communityGroup.id, isActive: true }));
    for (const l of frameworkLinks) await linkRepo.save(linkRepo.create({ ...l, groupId: frameworkGroup.id, isActive: true }));
    console.log('已创建示例友链分组与友链');
  }

  console.log('种子数据写入完成 ✅');
  await ds.destroy();
  process.exit(0);
}

async function ensureRole(roleRepo: any, permRepo: any, code: string, name: string, description: string, permIds: number[]) {
  let role = await roleRepo.findOne({ where: { code }, relations: ['permissions'] });
  const perms = await permRepo.findByIds(permIds);
  if (!role) {
    role = roleRepo.create({ code, name, description, permissions: perms });
  } else {
    role.permissions = perms;
    role.name = name;
    role.description = description;
  }
  return roleRepo.save(role);
}

main().catch((e) => { console.error('种子写入失败:', e); process.exit(1); });