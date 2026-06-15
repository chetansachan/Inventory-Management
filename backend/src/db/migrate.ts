import { env } from '../config/env.js';
import { runMigrations } from './runner.js';

const direction = process.argv[2] === 'down' ? 'down' : 'up';
const countArg = process.argv[3] ? Number(process.argv[3]) : undefined;

const applied = await runMigrations(env.DATABASE_URL, direction, countArg);

for (const migration of applied) {
  console.log(`${migration.direction === 'up' ? 'applied' : 'reverted'} ${migration.name}`);
}
console.log(`${applied.length} migration(s) ${direction === 'up' ? 'applied' : 'reverted'}`);
