import { NextResponse } from 'next/server';
import { NOTE_LABEL, issueBody, issueTitle, readNote } from '@/lib/feedback/note-issue';

/**
 * Playtest notes leave the phone (owner, December 15: "Sind meine Notizen im
 * Game dann immer direkt abgespeichert?"). A note stays in the browser's
 * library first; this route then files it as a GitHub issue labelled
 * `playtest-note` in the game's repository, where any agent reads it without
 * an export. A second call with the issue's number updates it (the transcript
 * of a voice note arrives later). Recordings and save points stay on the
 * device; the note keeps the seed and the moment.
 *
 * Needs `FEEDBACK_GITHUB_TOKEN` (a fine-grained token with "Issues: read and
 * write" on the repository); `FEEDBACK_GITHUB_REPO` overrides the repository.
 * Without a token the route says so and the game keeps the note locally.
 */
const DEFAULT_REPO = 'OskarKrafft/political-sandbox';

const token = () => process.env.FEEDBACK_GITHUB_TOKEN?.trim();
const repo = () => process.env.FEEDBACK_GITHUB_REPO?.trim() || DEFAULT_REPO;

export async function GET() {
  return NextResponse.json({ available: !!token() });
}

export async function POST(request: Request) {
  const key = token();
  if (!key) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  let body: unknown = null;
  try { body = await request.json(); } catch { /* not JSON */ }
  const note = readNote(body);
  if (!note) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  const raw = (body as Record<string, unknown>).issue;
  const issue = typeof raw === 'number' && Number.isInteger(raw) && raw > 0 ? raw : undefined;
  const url = `https://api.github.com/repos/${repo()}/issues${issue ? `/${issue}` : ''}`;
  try {
    const response = await fetch(url, {
      method: issue ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', 'User-Agent': 'mehrheiten-playtest-notes' },
      body: JSON.stringify({ title: issueTitle(note), body: issueBody(note), ...(issue ? {} : { labels: [NOTE_LABEL] }) }),
    });
    if (!response.ok) {
      console.warn('Notiz nicht an GitHub übergeben', response.status, await response.text().catch(() => ''));
      return NextResponse.json({ ok: false, error: 'github', status: response.status }, { status: 502 });
    }
    const made = await response.json() as { number: number; html_url: string };
    return NextResponse.json({ ok: true, issue: made.number, url: made.html_url });
  } catch (error) {
    console.warn('Notiz nicht an GitHub übergeben', error);
    return NextResponse.json({ ok: false, error: 'unreachable' }, { status: 502 });
  }
}
