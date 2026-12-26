import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// This kit contains a synthetic campaign only. No browser storage, user save,
// model key, API or live game server is needed to play either recording.
const root = resolve('build/yard');
const resources = root + '/Unity/Assets/Resources';
await mkdir(resources, { recursive: true });
await cp('scripts/yard/Unity', root + '/Unity', { recursive: true });
const out = resolve('build/record-yard.cjs');
await build({
  stdin: { contents: `
    import { governmentState } from './lib/game-engine/test-helpers';
    import { comparison } from './components/atlas/yard/record';
    import { district, works } from './components/atlas/yard/model';
    import { yardMesh } from './components/atlas/yard/mesh';
    const frames = comparison(governmentState(2,42).world);
    export default { frames, district, works, yardMesh };
  `, resolveDir: process.cwd(), loader:'ts' },
  platform: 'node', bundle: true, outfile: out, tsconfig: 'tsconfig.json',
});
const { frames, district, works, yardMesh } = (await import(pathToFileURL(out).href)).default.default;
await unlink(out);
const meshes = new Map();
for (const frame of frames) {
  const name = frame.city + '-' + Math.round(frame.progress * 1e6) + '-' + frame.status;
  frame.mesh = name;
  if (!meshes.has(frame.city)) meshes.set(frame.city, district(frame.city));
  if (!meshes.has(name)) meshes.set(name, works(frame));
}
for (const [name, parts] of meshes) {
  const floats = yardMesh(parts);
  const bytes = Buffer.alloc(floats.byteLength);
  floats.forEach((v,i) => bytes.writeFloatLE(v,4*i));
  await writeFile(resources + '/' + name + '.bytes', bytes);
}
const manifest = { version: 1, seed: 42, frames };
await writeFile(resources + '/yard.json', JSON.stringify(manifest,null,2));
const browser = await build({ entryPoints:['scripts/yard/viewer.ts'], bundle:true, minify:true, write:false,
  define:{ __RECORDING__:JSON.stringify(manifest) }, platform:'browser' });
const html = await readFile('scripts/yard/template.html','utf8');
const licence = await readFile('node_modules/three/LICENSE','utf8');
await writeFile(root + '/Majorities.html', html.replace('<!--PLAYER-->', () =>
  '<script>' + browser.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>\n<!--\n' + licence + '\n-->'));
await cp('scripts/yard/README.md',root+'/README.md');
console.log('Wrote '+ frames.length +' views and '+meshes.size+' meshes to '+root);
