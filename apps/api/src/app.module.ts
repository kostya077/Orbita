import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Auth, AuthController, AuthGuard } from './auth.js';
import { ChatController } from './chat.js';
import { Access, CommunityController } from './community.js';
import { Db } from './db.js';
import { FilesController } from './files.js';
import { Realtime } from './realtime.js';
import { VoiceController, VoiceService } from './voice.service.js';

@Module({
  imports: [ThrottlerModule.forRoot({ throttlers: [{ limit: 300, ttl: 60_000 }], getTracker: (req) => String(req.userId ?? req.ip), skipIf: (ctx) => ctx.getType() !== 'http', errorMessage: 'Забагато запитів. Зачекай хвилину' })],
  controllers: [AuthController, CommunityController, ChatController, FilesController, VoiceController],
  // Спершу вхід, потім ліміти: тоді ліміт рахується на користувача, а для входу й реєстрації на IP
  providers: [Db, Auth, Access, Realtime, VoiceService, { provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
