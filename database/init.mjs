import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
// Only the database and application services mount this volume, read-only.
const file = '/run/db-key/password';
if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o444 });
