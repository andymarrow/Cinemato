import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

/** Changes whenever any model or picture does. */
const stamp = () => { const h = createHash('sha1'), dir = join(import.meta.dirname, 'public/assets'); for (const f of (readdirSync(dir, { recursive: true, withFileTypes: true })).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name)).sort()) h.update(f.slice(dir.length)).update(readFileSync(f)); return h.digest('hex').slice(0, 10); };
export default defineConfig({ base: './', define: { __ASSETS__: JSON.stringify(stamp()) }, build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
