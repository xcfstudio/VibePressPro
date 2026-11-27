import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as sharp from 'sharp';
import { randomUUID } from 'crypto';
import { Asset } from '../../entities/asset.entity';
import { paginate } from '../../common/pagination.dto';

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const ALLOWED_MIMES = [...IMAGE_MIMES, 'application/pdf', 'application/zip',
  'text/plain', 'application/vnd.ms-excel', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

const THUMB_SIZES: Array<['sm' | 'md' | 'lg', number]> = [['sm', 400], ['md', 800], ['lg', 1600]];
const DEFAULT_SIZE = 'md';

@Injectable()
export class AssetService {
  private uploadDir: string;
  private maxSize: number;

  constructor(
    @InjectRepository(Asset) private assets: Repository<Asset>,
    private config: ConfigService,
  ) {
    this.uploadDir = path.resolve(process.cwd(), config.get<string>('UPLOAD_DIR', './uploads'));
    this.maxSize = Number(config.get<string>('UPLOAD_MAX_SIZE_MB', '10')) * 1024 * 1024;
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  private accessUrl(uuid: string, size?: string) {
    if (size && size !== DEFAULT_SIZE) return `/api/v1/getasset/${uuid}?size=${size}`;
    return `/api/v1/getasset/${uuid}`;
  }

  private thumbFileName(uuid: string, size: string) {
    return `${uuid}_${size}.webp`;
  }

  async upload(files: Express.Multer.File[], userId: number) {
    if (!files?.length) throw new BadRequestException('未选择文件');
    const results: Asset[] = [];
    for (const file of files) {
      const originalName = this.decodeOriginalName(file.originalname);
      if (!ALLOWED_MIMES.includes(file.mimetype)) throw new BadRequestException(`不支持的文件类型: ${file.mimetype}`);
      if (file.size > this.maxSize) throw new BadRequestException(`文件超过大小限制: ${originalName}`);
      const ext = this.extFromMime(file.mimetype);
      const uuid = randomUUID();
      const storedName = `${uuid}.${ext}`;
      const filePath = path.join(this.uploadDir, storedName);
      fs.writeFileSync(filePath, file.buffer);

      const asset = this.assets.create({
        uuid,
        originalName,
        storedName,
        mime: file.mimetype,
        size: file.size,
        path: filePath,
        url: this.accessUrl(uuid),
        thumbnails: {},
        uploadedBy: userId,
      });

      if (IMAGE_MIMES.includes(file.mimetype)) {
        try {
          const meta = await sharp(file.buffer).metadata();
          asset.width = meta.width || null;
          asset.height = meta.height || null;
          const thumbnails: any = {};
          for (const [key, width] of THUMB_SIZES) {
            if (meta.width && meta.width <= width) continue;
            const thumbName = this.thumbFileName(uuid, key);
            await sharp(file.buffer).resize({ width }).webp({ quality: 80 })
              .toFile(path.join(this.uploadDir, thumbName));
            thumbnails[key] = true;
          }
          asset.thumbnails = thumbnails;
        } catch (e) {
          // 图片解析失败仍保留原文件
        }
      }
      results.push(await this.assets.save(asset));
    }
    return results.length === 1 ? results[0] : results;
  }

  async list(page = 1, pageSize = 20, keyword?: string, type?: string) {
    const qb = this.assets.createQueryBuilder('a');
    if (type === 'image') qb.andWhere('a.mime LIKE :mime', { mime: 'image/%' });
    if (keyword) qb.andWhere('a.originalName ILIKE :kw', { kw: `%${keyword}%` });
    qb.orderBy('a.createdAt', 'DESC').skip((page - 1) * pageSize).take(pageSize);
    const [list, total] = await qb.getManyAndCount();
    return paginate(list, total, page, pageSize);
  }

  async getAccessUrlById(id: number, size?: string) {
    const asset = await this.assets.findOne({ where: { id } });
    if (!asset || !asset.uuid) throw new NotFoundException('资源不存在');
    return this.accessUrl(asset.uuid, size);
  }

  async findStreamable(uuid: string, size?: string) {
    const asset = await this.assets.findOne({ where: { uuid } });
    if (!asset || !asset.uuid) throw new NotFoundException('资源不存在');
    const target = size && ['sm', 'md', 'lg', 'original'].includes(size) ? size : DEFAULT_SIZE;
    let fileName: string;
    let mime: string;
    if (target === 'original') {
      fileName = asset.storedName;
      mime = asset.mime;
    } else if (asset.thumbnails?.[target as 'sm' | 'md' | 'lg']) {
      fileName = this.thumbFileName(asset.uuid, target);
      mime = 'image/webp';
    } else {
      fileName = asset.storedName;
      mime = asset.mime;
    }
    const filePath = path.join(this.uploadDir, fileName);
    if (!fs.existsSync(filePath)) throw new NotFoundException('文件不存在');
    return { filePath, mime, originalName: asset.originalName };
  }

  async remove(id: number, userId: number, isAdmin: boolean) {
    const asset = await this.assets.findOne({ where: { id } });
    if (!asset) throw new NotFoundException('资源不存在');
    if (!isAdmin && asset.uploadedBy !== userId) throw new ForbiddenException('只能删除自己上传的资源');
    this.deleteFileFromDisk(asset.path);
    if (asset.uuid) {
      for (const [key, exists] of Object.entries(asset.thumbnails || {})) {
        if (exists) this.deleteFileFromDisk(path.join(this.uploadDir, this.thumbFileName(asset.uuid, key)));
      }
    }
    await this.assets.remove(asset);
    return { success: true };
  }

  private deleteFileFromDisk(filePath: string) {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) {
      // 磁盘文件删除失败不阻断数据库删除
    }
  }

  private extFromMime(mime: string) {
    const map: Record<string, string> = {
      'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
      'image/gif': 'gif', 'image/avif': 'avif', 'application/pdf': 'pdf',
      'application/zip': 'zip', 'text/plain': 'txt', 'application/vnd.ms-excel': 'xls',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    };
    return map[mime] || 'bin';
  }

  private decodeOriginalName(name: string): string {
    try {
      const decoded = Buffer.from(name, 'latin1').toString('utf8');
      const roundTrip = Buffer.from(decoded, 'utf8').toString('latin1');
      if (roundTrip === name) return decoded;
      return name;
    } catch {
      return name;
    }
  }
}