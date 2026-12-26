// node tools/times/accept.ts file: does the app itself accept this programme? Run before it is published.
import { readFileSync } from 'node:fs';
import { FILMS, readTimes } from '../../src/lib/programme.ts';
const ok = readTimes(JSON.parse(readFileSync(process.argv[2], 'utf8')), FILMS.filter((f) => f.id[0] !== '~')); console.log(ok ? 'accepted' : 'NOT accepted'); process.exit(ok ? 0 : 1);
