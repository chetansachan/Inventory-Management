import { setTimeout as sleep } from 'node:timers/promises';
import { createDb } from '../db/client.js';
import { env } from '../config/env.js';
import { dispatchOutbox } from './outbox.js';

const db = createDb();

let running = true;
const stop = (signal: string) => {
  console.log(`received ${signal}, stopping worker`);
  running = false;
};
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));

console.log('outbox worker started');

while (running) {
  try {
    const processed = await dispatchOutbox(db);
    await sleep(processed > 0 ? 50 : env.WORKER_POLL_INTERVAL_MS);
  } catch (error) {
    console.error('worker iteration failed', error);
    await sleep(env.WORKER_POLL_INTERVAL_MS);
  }
}

await db.destroy();
console.log('outbox worker stopped');
