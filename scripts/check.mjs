import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

for (const folder of ['../web/js/', '../scripts/']) {
  const dir = new URL(folder, import.meta.url);
  for (const file of readdirSync(dir).filter(name => /\.m?js$/.test(name))) {
    execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, dir))], { stdio: 'inherit' });
  }
}
