import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const r = schema.safeParse(value);
  if (!r.success) throw new BadRequestException(r.error.issues[0]?.message ?? 'Некоректні дані');
  return r.data;
}
const line = (max: number, what: string) => z.string(`${what}: потрібен текст`).trim().max(max, `${what}: не більше ${max} символів`);
const required = (max: number, what: string) => line(max, what).min(1, `${what}: заповни поле`);
const FILE = /^\/api\/files\/[0-9a-f-]{36}$/;
const image = (...presets: string[]) => z.string().refine((v) => presets.includes(v) || FILE.test(v), 'Некоректне зображення');
const banner = image('nebula', 'mars', 'aurora', 'orbits');
const icon = image('mars', 'saturn', 'violet', 'galaxy');
const color = z.string().regex(/^#[0-9a-f]{6}$/, 'Некоректний колір');

export const id = z.uuid('Некоректний ідентифікатор');
export const registerBody = z.object({
  email: z.email('Некоректна пошта').max(254).transform((v) => v.toLowerCase()),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, 'Логін: 3–20 латинських літер, цифр або _'),
  password: z.string().min(8, 'Пароль: щонайменше 8 символів').max(128, 'Пароль: не більше 128 символів'),
});
export const loginBody = z.object({ login: z.string().trim().toLowerCase().min(1, 'Введи логін або пошту').max(254), password: z.string().min(1, 'Введи пароль').max(128) });
export const profileBody = z.object({ name: required(32, "Ім'я"), status: line(60, 'Статус'), bio: line(190, 'Про себе'), banner, color, avatar: z.union([z.literal(''), z.string().regex(FILE)]) });
export const createServerBody = z.object({ name: required(40, 'Назва'), icon, banner });
export const updateServerBody = createServerBody.extend({ about: line(100, 'Опис'), roles: z.array(z.object({ name: required(30, 'Назва ролі'), color })).max(50) });
export const channelBody = z.object({ type: z.enum(['text', 'news', 'voice', 'forum']), name: required(40, 'Назва каналу'), locked: z.boolean() });
export const messageBody = z.object({ text: required(2000, 'Повідомлення'), nonce: id });
export const emoji = z.string().max(16).regex(/^\p{RGI_Emoji}$/v, 'Некоректна реакція');
