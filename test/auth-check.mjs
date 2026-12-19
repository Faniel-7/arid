import { spawnSync } from 'node:child_process';

// The rendered Chromium audit is the source of truth for authentication UI
// behavior and geometry. Keep the legacy command as an alias for that suite.
const result = spawnSync(process.execPath, ['test/auth-rendered-audit.mjs'], {
  stdio: 'inherit',
  env: process.env,
});
process.exit(result.status ?? 1);
