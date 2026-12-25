import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { IoAdapter } from '@nestjs/platform-socket.io';
import cookieParser from 'cookie-parser';
import { raw } from 'express';
import { AppModule } from './app.module.js';

export async function createApp(quiet = false) {
  const app = await NestFactory.create(AppModule, quiet ? { logger: ['error'] } : {});
  app.use(cookieParser());
  app.use('/api/files', raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '1mb' }));
  app.useWebSocketAdapter(new IoAdapter(app));
  app.enableShutdownHooks();
  return app;
}
