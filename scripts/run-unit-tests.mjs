// Runs every unit test in the project with the right flags.
// Cross-platform — avoids PowerShell glob pitfalls (e.g. `[id]` in paths) and
// Node's test-runner glob expansion (which treats `[id]` as a character class).
//
// We invoke each file directly via `tsx <file>` instead of `tsx --test <files>`.
// Top-level `test()` calls in each file register themselves with Node's
// in-process test runner; tsx auto-runs them on script invocation. The
// `--experimental-test-module-mocks` flag is required by `.test.mts` files
// that use `mock.module` — it's a harmless no-op for files that don't mock.
//
// Usage: node scripts/run-unit-tests.mjs

import { spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import process from 'node:process';

const ROOTS = ['services', 'utils', 'app'];
const PATTERNS = ['**/*.test.ts', '**/*.test.mts'];

const toPosix = (p) => p.replaceAll('\\', '/');

const files = ROOTS.flatMap((root) =>
  PATTERNS.flatMap((pattern) =>
    globSync(pattern, {
      cwd: root,
      exclude: (p) => p.includes('node_modules'),
      recursive: true,
    }).map((rel) => `${root}/${toPosix(rel)}`)
  )
).sort();

if (files.length === 0) {
  console.error('No unit test files found under', ROOTS.join(', '));
  process.exit(1);
}

let failed = false;
for (const file of files) {
  console.log(`\n━━━ ${file} ━━━`);
  const result = spawnSync(
    'npx',
    ['tsx', '--experimental-test-module-mocks', file],
    { stdio: 'inherit', shell: true }
  );
  if (result.error) {
    console.error('spawn failed:', result.error);
    failed = true;
    continue;
  }
  if (result.status !== 0) failed = true;
}

process.exit(failed ? 1 : 0);
