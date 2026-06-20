import { buildApp } from './app.js';
import { env } from './config/env.js';

const app = await buildApp();

async function start(): Promise<void> {
  try {
    await app.listen({ host: env.HOST, port: env.PORT });
    app.log.info({ docs: `${env.HOST}:${env.PORT}/docs` }, 'inventory api listening');
  } catch (error) {
    app.log.error(error, 'failed to start');
    process.exit(1);
  }
}

const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
  app.log.info({ signal }, 'shutting down gracefully');
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  try {
    await app.close();
  } finally {
    clearTimeout(force);
    process.exit(0);
  }
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await start();
