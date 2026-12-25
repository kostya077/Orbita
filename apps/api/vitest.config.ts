import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { env: { DATA_DIR: 'memory', AUTH_LIMIT: '1000', LIVEKIT_URL: 'wss://example.test', LIVEKIT_API_KEY: 'key', LIVEKIT_API_SECRET: 'secret-that-is-long-enough-for-hs256' } } });
