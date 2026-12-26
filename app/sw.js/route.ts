import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Render once per production build. Include the separate engine worker and
// its imports even if the player installs before they run a first simulation.
export const dynamic = 'force-static';

export async function GET() {
  const root = process.cwd();
  const files = await readdir(/* turbopackIgnore: true */ join(root, '.next/static'), { recursive: true });
  const assets = files.filter(path => /^(chunks|media)\/.*\.(js|css|woff2)$/.test(path))
    .map(path => '/_next/static/' + path).sort();
  if (!assets.some(path => path.endsWith('.js'))) throw new Error('Missing production chunks for the offline game');
  const source = await readFile(join(root, 'app/sw.js/worker.js'), 'utf8');
  const build = { revision: randomUUID(), assets };
  return new Response('const build = ' + JSON.stringify(build) + ';\n' + source, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
  });
}
