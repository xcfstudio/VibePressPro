import * as sanitizeHtml from 'sanitize-html';
import TurndownService = require('turndown');
import { gfm } from 'turndown-plugin-gfm';
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: true });

/** 富文本白名单清洗（XSS 防护），SSR 前必须调用 */
export function sanitizeHtmlContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'u', 's', 'del',
      'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'img', 'table', 'thead',
      'tbody', 'tr', 'th', 'td', 'hr', 'figure', 'figcaption', 'span', 'div',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      '*': ['class', 'style'],
    },
    allowedSchemes: ['http', 'https', 'mailto', ''],
    allowedSchemesByTag: {
      a: ['http', 'https', 'mailto', ''],
      img: ['http', 'https', 'data', ''],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }),
    },
    allowedStyles: {
      '*': {
        color: [/^#(0x)?[0-9a-f]+$/i, /^rgb\(/, /^[a-z]+$/i],
        'text-align': [/^left$/, /^right$/, /^center$/, /^justify$/],
      },
    },
  });
}

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
turndown.use(gfm);
export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html || '');
}

export function markdownToHtml(md: string): string {
  return marked.parse(md || '', { async: false }) as string;
}

export function countWords(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9]+/g) || []).length;
  return cjk + words;
}

export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.round(wordCount / 300));
}

/** 生成 SEO slug：支持中文保留（编码由前端处理），空白转连字符 */
export function toSlug(input: string): string {
  const base = input.trim().toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `post-${Date.now()}`;
}

/** 生成字母数字混合的随机 slug（base36 时间戳 + base36 随机串）：无中文、URL 友好、必含字母以避免与数字 id 歧义 */
export function randomSlug(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 文章 slug：仅保留 ASCII 单词字符与连字符（自动剔除中文等非 ASCII）；为空或纯数字时回退到字母数字混合随机 slug，避免与文章 id 冲突 */
export function toPostSlug(input?: string): string {
  const base = (input || '').trim().toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base && !/^\d+$/.test(base) ? base : randomSlug();
}