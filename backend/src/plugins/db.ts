import fp from 'fastify-plugin';
import { sql, type Kysely, type Transaction } from 'kysely';
import type { FastifyInstance } from 'fastify';
import { createDb, runInTransaction } from '../db/client.js';
import type { DB } from '../db/types.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Kysely<DB>;
    withTransaction<T>(fn: (trx: Transaction<DB>) => Promise<T>): Promise<T>;
  }
}

export default fp(
  async (app: FastifyInstance) => {
    const db = createDb();
    app.decorate('db', db);
    app.decorate('withTransaction', <T>(fn: (trx: Transaction<DB>) => Promise<T>) =>
      runInTransaction(db, fn),
    );

    app.addHook('onClose', async () => {
      await db.destroy();
    });

    app.decorate('pingDb', async () => {
      await sql`select 1`.execute(db);
    });
  },
  { name: 'db' },
);

declare module 'fastify' {
  interface FastifyInstance {
    pingDb(): Promise<void>;
  }
}
