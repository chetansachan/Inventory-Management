import { existsSync } from 'node:fs';
import path from 'node:path';
import { runner } from 'node-pg-migrate';

function resolveMigrationsDir(): string {
  const candidates = [
    // running from src (tsx) or dist (compiled output)
    path.join(import.meta.dirname ?? '', 'migrations'),
    path.resolve(process.cwd(), 'src', 'db', 'migrations'),
    path.resolve(process.cwd(), 'dist', 'db', 'migrations'),
  ];

  return candidates.find((candidate) => candidate && existsSync(candidate)) ?? candidates[1]!;
}

export const MIGRATIONS_DIR = resolveMigrationsDir();

export interface MigrationResult {
  name: string;
  direction: 'up' | 'down';
}

export async function runMigrations(
  databaseUrl: string,
  direction: 'up' | 'down' = 'up',
  count?: number,
): Promise<MigrationResult[]> {
  const applied = await runner({
    databaseUrl,
    dir: MIGRATIONS_DIR,
    direction,
    count: count ?? (direction === 'up' ? Infinity : 1),
    migrationsTable: 'pgmigrations',
    singleTransaction: true,
    log: () => {},
  });

  return applied.map((migration) => ({
    name: migration.name,
    direction,
  }));
}
