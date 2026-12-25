import { argon2, createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Body, type CanActivate, ConflictException, Controller, createParamDecorator, type ExecutionContext, HttpCode, Inject, Injectable, Post, Req, Res, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { jwtVerify, SignJWT } from 'jose';
import { Db, dataDir } from './db.js';
import { Prisma } from './generated/client.js';
import { loginBody, parse, registerBody } from './validate.js';

/* ---------- паролі: Argon2id, параметри OWASP ---------- */
const derive = promisify(argon2);
const PARAMS = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };
export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16);
  const tag = await derive('argon2id', { message: password, nonce, ...PARAMS });
  return `argon2id$${PARAMS.memory}$${PARAMS.passes}$${PARAMS.parallelism}$${nonce.toString('base64')}$${tag.toString('base64')}`;
}
export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, memory, passes, parallelism, nonce, tag] = stored.split('$');
  if (algorithm !== 'argon2id' || !nonce || !tag) return false;
  const want = Buffer.from(tag, 'base64');
  const got = await derive('argon2id', { message: password, nonce: Buffer.from(nonce, 'base64'), memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism), tagLength: want.length });
  return timingSafeEqual(got, want);
}

/* ---------- токени ---------- */
const ACCESS_SECONDS = 15 * 60, REFRESH_MS = 30 * 86400_000, GRACE_MS = 20_000;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

function loadSecret(): Uint8Array {
  if (process.env.JWT_SECRET) {
    if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET має містити щонайменше 32 символи');
    return new TextEncoder().encode(process.env.JWT_SECRET);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Для production потрібен JWT_SECRET');
  const dir = dataDir();
  if (dir === 'memory') return randomBytes(32);
  const file = join(dir, 'jwt.key');
  if (!existsSync(file)) { mkdirSync(dir, { recursive: true }); writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 }); }
  return new TextEncoder().encode(readFileSync(file, 'utf8').trim());
}

@Injectable()
export class Auth {
  private readonly secret = loadSecret();
  private readonly decoy = hashPassword(randomUUID()); // однаковий час відповіді, коли логіна не існує
  constructor(@Inject(Db) private readonly db: Db) {}

  async register(body: unknown) {
    const { password, ...data } = parse(registerBody, body);
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.db.user.create({ data: { ...data, name: data.username, passwordHash } });
      return this.open(user.id, randomUUID());
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Такий логін або пошта вже зайняті');
      throw e;
    }
  }

  async login(body: unknown) {
    const { login, password } = parse(loginBody, body);
    const user = await this.db.user.findFirst({ where: { OR: [{ username: login }, { email: login }] } });
    const ok = await checkPassword(password, user?.passwordHash ?? (await this.decoy));
    if (!user || !ok) throw new UnauthorizedException('Неправильний логін або пароль');
    await this.db.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
    return this.open(user.id, randomUUID());
  }

  /** Одноразові refresh-токени. Повтор старого токена після паузи означає крадіжку: закриваємо весь сеанс. */
  async refresh(token: unknown) {
    const row = typeof token === 'string' ? await this.db.refreshToken.findUnique({ where: { hash: sha(token) } }) : null;
    if (!row || row.expiresAt < new Date()) throw new UnauthorizedException('Увійди знову');
    // коротка пауза потрібна, бо дві вкладки можуть оновити сеанс одночасно
    if (row.rotatedAt && Date.now() - row.rotatedAt.getTime() > GRACE_MS) {
      await this.db.refreshToken.deleteMany({ where: { familyId: row.familyId } });
      throw new UnauthorizedException('Увійди знову');
    }
    if (!row.rotatedAt) await this.db.refreshToken.updateMany({ where: { id: row.id, rotatedAt: null }, data: { rotatedAt: new Date() } });
    return this.open(row.userId, row.familyId);
  }

  async logout(token: unknown) {
    const row = typeof token === 'string' ? await this.db.refreshToken.findUnique({ where: { hash: sha(token) } }) : null;
    if (row) await this.db.refreshToken.deleteMany({ where: { familyId: row.familyId } });
  }

  async verify(token: string): Promise<{ userId: string; expiresAt: number }> {
    try {
      const { payload } = await jwtVerify(token, this.secret, { algorithms: ['HS256'], audience: 'orbita' });
      return { userId: payload.sub!, expiresAt: payload.exp! * 1000 };
    } catch { throw new UnauthorizedException('Сеанс завершився'); }
  }

  private async open(userId: string, familyId: string) {
    const refresh = randomBytes(32).toString('base64url');
    await this.db.refreshToken.create({ data: { userId, familyId, hash: sha(refresh), expiresAt: new Date(Date.now() + REFRESH_MS) } });
    const access = await new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setAudience('orbita').setIssuedAt().setExpirationTime(`${ACCESS_SECONDS}s`).sign(this.secret);
    return { access, refresh };
  }
}

/* ---------- захист маршрутів: усе закрито, крім позначеного @Public ---------- */
const PUBLIC = 'public';
export const Public = () => SetMetadata(PUBLIC, true);
type Authed = Request & { userId?: string };
export const UserId = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Authed>().userId!);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(Auth) private readonly auth: Auth, @Inject(Reflector) private readonly reflector: Reflector) {}
  async canActivate(ctx: ExecutionContext) {
    if (ctx.getType() !== 'http' || this.reflector.getAllAndOverride<boolean>(PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<Authed>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Потрібен вхід');
    req.userId = (await this.auth.verify(token)).userId;
    return true;
  }
}

const COOKIE = 'orbita_refresh';
const cookie = () => ({ httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production', path: '/api/auth' });
const readCookie = (req: Request) => (req.cookies as Record<string, unknown>)[COOKIE];
const attempts = () => Throttle({ default: { limit: Number(process.env.AUTH_LIMIT ?? 10), ttl: 60_000 } });

@Public()
@Controller('api/auth')
export class AuthController {
  constructor(@Inject(Auth) private readonly auth: Auth) {}
  private send(res: Response, t: { access: string; refresh: string }) { res.cookie(COOKIE, t.refresh, { ...cookie(), maxAge: REFRESH_MS }); return { access: t.access }; }

  @Post('register') @attempts()
  async register(@Body() body: unknown, @Res({ passthrough: true }) res: Response) { return this.send(res, await this.auth.register(body)); }
  @Post('login') @HttpCode(200) @attempts()
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) { return this.send(res, await this.auth.login(body)); }
  @Post('refresh') @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) { return this.send(res, await this.auth.refresh(readCookie(req))); }
  @Post('logout') @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { await this.auth.logout(readCookie(req)); res.clearCookie(COOKIE, cookie()); }
}
