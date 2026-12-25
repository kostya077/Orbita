import { expect, it, vi } from 'vitest';
vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
const { merge } = await import('./store');
import type { Message } from './types';
const m = (id: string, at: string, o: Partial<Message> = {}): Message => ({ id, nonce: id, channelId: 'c', text: id, createdAt: at, author: { id: 'u' } as Message['author'], reacts: [], ...o });

it('підтвердження замінює чернетку, а не дублює її', () => {
  const out = merge([m('a', '1'), m('tmp', '9', { nonce: 'n', state: 'sending' })], [m('b', '2', { nonce: 'n' })]);
  expect(out.map((x) => x.id)).toEqual(['a', 'b']); expect(out[1]!.state).toBeUndefined();
});
it('старіша сторінка стає на початок, невідправлене лишається внизу', () => {
  expect(merge([m('c', '3'), m('x', '0', { state: 'failed' })], [m('b', '2'), m('a', '1')]).map((x) => x.id)).toEqual(['a', 'b', 'c', 'x']);
});
