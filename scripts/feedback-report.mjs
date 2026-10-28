#!/usr/bin/env node
// Turns exported playtest notes (the file "Alle exportieren" writes) into a report to read and evaluate:
// one Markdown file in order of play, with each note's moment, its words, the transcript of its voice note,
// and beside it the audio files and the save points as save files ("Spielstand aus Datei laden" loads one).
//
// Usage: node scripts/feedback-report.mjs <mehrheiten-notizen-….json> [output folder]
// The output folder defaults to docs/playtesting/notes/<date of the export>.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [input, outArg] = process.argv.slice(2);
if (!input) {
  console.error('Aufruf: node scripts/feedback-report.mjs <notizen.json> [Ausgabeordner]');
  process.exit(1);
}
const file = JSON.parse(readFileSync(input, 'utf8'));
if (file.format !== 'mehrheiten-playtest-notizen') {
  console.error('Die Datei ist kein Export von Playtest-Notizen.');
  process.exit(1);
}
const out = outArg ?? join('docs', 'playtesting', 'notes', file.exportedAt.slice(0, 10));
mkdirSync(out, { recursive: true });

const when = ms => new Date(ms).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin' });
const notes = [...file.notes].sort((a, b) => a.createdAt - b.createdAt);
const tags = new Map();
for (const note of notes) for (const tag of note.tags) tags.set(tag, (tags.get(tag) ?? 0) + 1);

const lines = [
  `# Playtest-Notizen vom ${file.exportedAt.slice(0, 10)}`,
  '',
  `${notes.length} Notizen${tags.size ? ` · ${[...tags].map(([tag, count]) => `${tag} ${count}`).join(' · ')}` : ''}. Spielstände der Momente liegen als Dateien daneben und lassen sich im Spiel unter „Spielstände → Spielstand aus Datei laden“ öffnen.`,
  '',
];
let index = 0;
for (const note of notes) {
  index++;
  const moment = [note.context.party, note.context.month, note.context.role, note.context.screen].filter(Boolean).join(' · ');
  lines.push(`## ${index}. ${when(note.createdAt)} — ${moment || 'ohne Spiel'}`, '');
  if (note.tags.length) lines.push(`**${note.tags.join(' · ')}**`, '');
  if (note.text) lines.push(note.text, '');
  if (note.transcript) lines.push(`> ${note.transcript.replace(/\n/g, '\n> ')}`, '', `*(Sprachnotiz, transkribiert mit ${note.transcriptBy ?? 'unbekanntem Modell'})*`, '');
  if (note.audio) {
    const [header, data] = note.audio.split(',');
    const extension = header.includes('mp4') ? 'm4a' : header.includes('ogg') ? 'ogg' : 'webm';
    const name = `notiz-${String(index).padStart(2, '0')}.${extension}`;
    writeFileSync(join(out, name), Buffer.from(data, 'base64'));
    lines.push(`Aufnahme: [${name}](${name})${note.audioMs ? ` (${Math.round(note.audioMs / 1000)} s)` : ''}`, '');
  }
  if (note.savePointId && file.saves?.[note.savePointId]) {
    const name = `spielstand-${String(index).padStart(2, '0')}.json`;
    writeFileSync(join(out, name), JSON.stringify(file.saves[note.savePointId]));
    lines.push(`Moment zum Laden: [${name}](${name})`, '');
  }
  if (note.context.recent?.length) lines.push(`Kurz davor: ${note.context.recent.join(' · ')}`, '');
  if (note.context.seed) lines.push(`<sub>Spiel ${note.context.gameId ?? '–'} · Saat ${note.context.seed} · Runde ${note.context.round ?? '–'} · Detailstufe ${note.context.detail ?? '–'}</sub>`, '');
}
writeFileSync(join(out, 'bericht.md'), lines.join('\n'));
console.log(`${notes.length} Notizen → ${join(out, 'bericht.md')}`);
