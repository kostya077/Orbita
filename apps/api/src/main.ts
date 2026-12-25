import { createApp } from './app.js';

const app = await createApp();
// Слухаємо лише цей компʼютер. Доступ з інтернету має йти через HTTPS-проксі.
await app.listen(Number(process.env.PORT ?? 3001), '127.0.0.1');
