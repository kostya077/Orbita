import { BadRequestException, Controller, Get, Inject, NotFoundException, Param, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public, UserId } from './auth.js';
import { Db } from './db.js';
import { id, parse } from './validate.js';

/** Тип визначаємо за вмістом, а не за словами клієнта. SVG заборонено: він може містити скрипти. */
export function sniff(b: Buffer): string | null {
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

@Controller('api/files')
export class FilesController {
  constructor(@Inject(Db) private readonly db: Db) {}

  @Post() @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async upload(@UserId() me: string, @Req() req: Request) {
    const data: unknown = req.body;
    const mime = Buffer.isBuffer(data) ? sniff(data) : null;
    if (!mime) throw new BadRequestException('Потрібен файл PNG, JPG або WebP');
    const f = await this.db.file.create({ data: { ownerId: me, mime, data: new Uint8Array(data as Buffer) }, select: { id: true } });
    return { url: `/api/files/${f.id}` };
  }

  // <img> не надсилає токен, тому доступ дає випадкова адреса файлу
  @Public() @Get(':id')
  async file(@Param('id') fid: string, @Res() res: Response) {
    const f = await this.db.file.findUnique({ where: { id: parse(id, fid) } });
    if (!f) throw new NotFoundException();
    res.set({ 'Content-Type': f.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cache-Control': 'public, max-age=31536000, immutable' }).send(Buffer.from(f.data));
  }
}
