/* HTTP-клієнт. Токен доступу живе лише в памʼяті, refresh-токен у httpOnly cookie, недоступній для скриптів. */
export class ApiError extends Error { constructor(message: string, readonly status: number, readonly code?: string) { super(message); } }

let access: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onExpired = () => {};
export const setAccess = (t: string | null) => { access = t; };
export const getAccess = () => access;
export const whenExpired = (f: () => void) => { onExpired = f; };

async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  const file = body instanceof Blob;
  try {
    return await fetch('/api' + path, { method, headers: { ...(access && { Authorization: `Bearer ${access}` }), ...(body !== undefined && { 'Content-Type': file ? body.type : 'application/json' }) }, body: file ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError('Немає звʼязку із сервером Orbita', 0); }
}
async function read<T>(r: Response): Promise<T> {
  const data = (await r.json().catch(() => null)) as (T & { message?: string; code?: string }) | null;
  if (!r.ok) throw new ApiError(r.status === 413 ? 'Файл завеликий: максимум 1 МБ' : r.status >= 500 && !data?.code ? 'Сервер Orbita не відповідає. Спробуй ще раз' : (data?.message ?? 'Щось пішло не так'), r.status, data?.code);
  return data as T;
}
/** true: сеанс оновлено; false: потрібен вхід. Мережеву помилку кидає далі, щоб не розлогінити людину через обрив. */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const r = await raw('POST', '/auth/refresh');
    if (r.status === 401) { access = null; return false; }
    access = (await read<{ access: string }>(r)).access; return true;
  })().finally(() => { refreshing = null; });
  return refreshing;
}
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let r = await raw(method, path, body);
  if (r.status === 401 && !path.startsWith('/auth/')) {
    if (await refresh()) r = await raw(method, path, body); else onExpired();
  }
  return read<T>(r);
}
