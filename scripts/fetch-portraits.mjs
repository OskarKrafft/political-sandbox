#!/usr/bin/env node
/**
 * Fetches licensed portraits of the scenario's real politicians from
 * Wikimedia Commons (via each person's Wikidata image, P18) and lists them in
 * lib/game-data/portraits.json with author, licence and source.
 *
 *   node scripts/fetch-portraits.mjs            # every real person without a photo
 *   node scripts/fetch-portraits.mjs --dry-run  # only report what it would take
 *
 * Needs network access to wikidata.org and commons.wikimedia.org (the cloud
 * sandbox the game was built in has none: this script was not run there).
 * Only free licences are taken (CC0, public domain, CC BY, CC BY-SA); check
 * the list before committing — a wrong match (another person of the same
 * name) is possible, and the portraits show real people.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = join(root, 'lib/game-data/portraits.json');
const OUT = join(root, 'public/portraits');
const PEOPLE = join(root, 'lib/game-data/scenario-2025/people.ts');
const HEADERS = { 'User-Agent': 'MehrheitenPortraitFetcher/1.0 (political simulation game; one-off fetch of licensed portraits)' };
const FREE = /^(cc0|public domain|pd|cc[ -]by(-sa)?[ -]\d\.\d)/i;
const POLITICIAN = 'Q82955';
const dryRun = process.argv.includes('--dry-run');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function json(url) {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.json();
}
const strip = html => String(html ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** The real people of the scenario: every `id: '…', name: '…'` except the fictional talents. */
async function realPeople() {
  const source = await readFile(PEOPLE, 'utf8');
  const people = [...source.matchAll(/id: '([^']+)', name: '([^']+)'/g)].map(([, id, name]) => ({ id, name }));
  return people.filter(person => !person.id.startsWith('talent-'));
}

/** The Wikidata item of a German politician by name, with an image. */
async function imageOf(name) {
  const search = await json(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=de&uselang=de&type=item&limit=5&search=${encodeURIComponent(name)}`);
  const ids = (search.search ?? []).map(entry => entry.id);
  if (!ids.length) return null;
  const entities = await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|descriptions&languages=de&ids=${ids.join('|')}`);
  for (const id of ids) {
    const entity = entities.entities?.[id];
    const claims = entity?.claims ?? {};
    const occupations = (claims.P106 ?? []).map(claim => claim.mainsnak?.datavalue?.value?.id);
    const description = entity?.descriptions?.de?.value ?? '';
    const politician = occupations.includes(POLITICIAN) || /politiker/i.test(description);
    const image = claims.P18?.[0]?.mainsnak?.datavalue?.value;
    if (politician && image) return { item: id, image, description };
  }
  return null;
}

/** A thumbnail URL and the credit of a Commons file. */
async function commons(file) {
  const data = await json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&titles=${encodeURIComponent(`File:${file}`)}`);
  const page = Object.values(data.query?.pages ?? {})[0];
  const info = page?.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata ?? {};
  return {
    thumb: info.thumburl ?? info.url,
    author: strip(meta.Artist?.value) || 'unbekannt',
    license: strip(meta.LicenseShortName?.value) || '',
    source: info.descriptionurl,
  };
}

const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
await mkdir(OUT, { recursive: true });
const report = [];
for (const person of await realPeople()) {
  if (manifest[person.id]) continue;
  try {
    const found = await imageOf(person.name);
    await sleep(300);
    if (!found) { report.push(`– ${person.name}: kein Bild auf Wikidata`); continue; }
    const file = await commons(found.image);
    await sleep(300);
    if (!file) { report.push(`– ${person.name}: Datei nicht gefunden (${found.image})`); continue; }
    if (!FREE.test(file.license)) { report.push(`– ${person.name}: Lizenz nicht frei genug (${file.license || 'keine Angabe'})`); continue; }
    const name = `${person.id}.jpg`;
    if (!dryRun) {
      const response = await fetch(file.thumb, { headers: HEADERS });
      if (!response.ok) throw new Error(`${response.status} for ${file.thumb}`);
      await writeFile(join(OUT, name), Buffer.from(await response.arrayBuffer()));
      manifest[person.id] = { file: name, author: file.author, license: file.license, source: file.source };
    }
    report.push(`✓ ${person.name} (${found.item}, ${found.description}): ${file.license}, ${file.author}`);
    await sleep(300);
  } catch (error) {
    report.push(`! ${person.name}: ${error.message}`);
  }
}
if (!dryRun) await writeFile(MANIFEST, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
console.log(report.join('\n'));
console.log(dryRun ? '\nProbelauf: nichts geschrieben.' : `\n${Object.keys(manifest).length} Porträts in lib/game-data/portraits.json. Bitte jede Zuordnung prüfen, bevor Sie sie committen.`);
