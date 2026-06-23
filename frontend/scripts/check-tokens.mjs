import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'src');
const allowed = new Set([
  path.join(root, 'styles', 'tokens.css'),
  path.join(root, 'styles', 'base.css'),
  path.join(root, 'motion', 'tokens.ts'),
  path.join(root, 'lib', 'api', 'schema.d.ts'),
]);

const checks = [
  { name: 'raw hex color', pattern: /#[0-9a-fA-F]{3,8}\b/g },
  { name: 'raw px value', pattern: /\b\d+(?:\.\d+)?px\b/g },
  { name: 'raw ms value', pattern: /\b\d+ms\b/g },
];

function walk(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else if (/\.(ts|tsx|css)$/.test(entry)) files.push(full);
  }
  return files;
}

const violations = [];
for (const file of walk(root)) {
  if (allowed.has(file)) continue;
  const content = readFileSync(file, 'utf8');
  for (const check of checks) {
    const matches = content.match(check.pattern);
    if (matches) {
      for (const match of matches) {
        violations.push(`${path.relative(process.cwd(), file)}: ${check.name} "${match}"`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Token violations (only tokens.css and motion/tokens.ts may define raw values):');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('token check passed: no raw hex, px or ms values outside the token layer');
