import type { Theme } from './art';

export interface User { id: string; username: string; name: string; status: string; bio: string; banner: string; color: string; avatar: string }
export interface Member extends User { online: boolean }
export interface Me extends User { email: string }
export type ChannelType = 'text' | 'news' | 'voice' | 'forum';
export interface Channel { id: string; type: ChannelType; name: string; topic: string; locked: boolean; unread: number }
export interface Role { id?: string; name: string; color: string }
export interface Server { id: string; name: string; about: string; icon: string; banner: string; ownerId: string; roles: Role[]; channels: Channel[]; members: Member[] }
export interface Reaction { emoji: string; users: string[] }
export interface Message { id: string; channelId: string; nonce: string; text: string; createdAt: string; author: User; reacts: Reaction[]; state?: 'sending' | 'failed' }
export interface Invite { id: string; name: string; about: string; icon: string; banner: string; total: number }
export type Profile = Pick<User, 'name' | 'status' | 'bio' | 'banner' | 'color' | 'avatar'>;
export interface Look { theme: Theme; accent: string; wall: string; size: number; compact: boolean; anim: boolean }
