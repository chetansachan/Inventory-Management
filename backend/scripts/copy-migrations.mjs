import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';

const source = path.join(process.cwd(), 'src', 'db', 'migrations');
const target = path.join(process.cwd(), 'dist', 'db', 'migrations');

if (!existsSync(source)) {
  console.error(`migrations directory not found: ${source}`);
  process.exit(1);
}

cpSync(source, target, { recursive: true });
console.log(`copied migrations to ${target}`);
