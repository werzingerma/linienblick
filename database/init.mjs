import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

// Each credential has its own volume. Keep the existing admin password on upgrades.
for (const volume of ['db-key', 'api-key', 'worker-key']) {
  const file = '/run/' + volume + '/password';
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o444 });
}
