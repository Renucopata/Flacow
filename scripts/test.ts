import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

// Some Windows shells open the folder as d: instead of D:, and Vitest then loads itself twice and fails.
// Starting it from the real path avoids that.
const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], {
  cwd: realpathSync.native('.'),
  stdio: 'inherit',
});
process.exit(status ?? 1);
