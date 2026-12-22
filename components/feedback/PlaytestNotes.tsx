"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCopy, Download, Loader2, Mic, MessageSquarePlus, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useGameStore } from '@/lib/store/gameStore';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { useScreenStore } from '@/lib/feedback/screen';
import { keepStorage, needsSync, syncAvailable, syncNote, syncPending } from '@/lib/feedback/sync';
import { deleteNote, listNotes, NOTE_TAGS, noteContext, notesAsText, notesFileText, putNote, type PlaytestNote } from '@/lib/feedback/notes';
import { newSaveId, savesAvailable } from '@/lib/saves/library';
import { setSavePoint } from '@/lib/saves/session';
import { aiOptions } from '@/lib/store/aiSettings';
import { cn } from '@/lib/utils';

const when = (ms: number) => new Date(ms).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
const seconds = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`;
const recordingSupported = () => typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** A voice note: record, listen back, discard. */
function useRecorder() {
  const [state, setState] = useState<'idle' | 'recording' | 'done' | 'denied'>('idle');
  const [audio, setAudio] = useState<{ blob: Blob; ms: number } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setElapsed(Date.now() - started.current), 250);
    return () => clearInterval(timer);
  }, [state]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(candidate => MediaRecorder.isTypeSupported?.(candidate));
      const media = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        setAudio({ blob: new Blob(chunks, { type: media.mimeType || type || 'audio/webm' }), ms: Date.now() - started.current });
        setState('done');
      };
      recorder.current = media;
      started.current = Date.now();
      setElapsed(0);
      media.start();
      setState('recording');
    } catch {
      setState('denied');
    }
  };
  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();
  const discard = () => { setAudio(null); setState('idle'); };
  return { state, audio, elapsed, start, stop, discard };
}

function AudioPlayer({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio controls src={url} className="h-9 w-full max-w-sm" />;
}

/** A new note: words, labels, a voice note, and the moment. */
function NewNote({ onSaved }: { onSaved: () => void }) {
  const state = useGameStore(store => store.state);
  const screen = useScreenStore(store => store.screen);
  const detail = useUiPreferences(store => store.detailLevel);
  const [text, setText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [attach, setAttach] = useState(true);
  const [transcribe, setTranscribe] = useState(true);
  const [transcription, setTranscription] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const voice = useRecorder();
  useEffect(() => {
    let live = true;
    fetch('/api/feedback/transcribe').then(response => response.json()).then(body => { if (live) setTranscription(!!body.available); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const context = noteContext(state, screen, detail);
  const inGame = state.gameStarted && !!state.gameId;

  const save = async () => {
    const id = newSaveId();
    const point = inGame && attach ? await setSavePoint(`Notiz: ${(text.trim() || tags.join(', ') || 'Sprachnotiz').slice(0, 40)}`).catch(() => null) : null;
    const note: PlaytestNote = {
      id, createdAt: Date.now(), text: text.trim(), tags, context,
      ...(voice.audio ? { audio: voice.audio.blob, audioType: voice.audio.blob.type, audioMs: voice.audio.ms } : {}),
      ...(point ? { savePointId: point.id } : {}),
    };
    await putNote(note);
    keepStorage();
    setStatus('Notiz gespeichert.');
    setText(''); setTags([]); voice.discard();
    onSaved();
    // The note leaves the phone as soon as it can; it stays in the library either way.
    const cloud = await syncAvailable();
    let current = note;
    if (cloud) {
      const sent = await syncNote(note);
      if (sent) current = sent;
      setStatus(sent ? `Notiz gespeichert und gesichert (#${sent.synced!.issue}).` : 'Notiz gespeichert; das Sichern gelingt später (die Notiz bleibt auf diesem Gerät).');
      onSaved();
    }
    // The transcript follows; the note is kept either way.
    if (note.audio && transcription && transcribe) {
      const form = new FormData();
      form.append('audio', note.audio, `notiz.${note.audio.type.includes('mp4') ? 'm4a' : note.audio.type.includes('ogg') ? 'ogg' : 'webm'}`);
      const options = aiOptions('transcribe');
      if (options.model) form.append('model', options.model);
      if (options.timeoutMs) form.append('timeoutMs', String(options.timeoutMs));
      setStatus('Notiz gespeichert; die Sprachnotiz wird transkribiert …');
      const answer = await fetch('/api/feedback/transcribe', { method: 'POST', body: form }).then(response => response.json()).catch(() => null);
      if (answer?.ok) {
        const heard = { ...current, transcript: answer.text, transcriptBy: answer.model };
        await putNote(heard);
        const sent = cloud ? await syncNote(heard) : null;
        setStatus(sent ? `Notiz gespeichert, transkribiert und gesichert (#${sent.synced!.issue}).` : 'Notiz gespeichert und transkribiert.');
        onSaved();
      } else setStatus('Notiz gespeichert; die Transkription gelang nicht (die Aufnahme bleibt erhalten).');
    }
  };

  return (
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>
      <p className="text-xs text-muted-foreground">Moment: {[context.month, context.screen].filter(Boolean).join(' · ')}{context.party ? ` · ${context.party}` : ''}</p>
      <textarea value={text} onChange={event => setText(event.target.value)} rows={4} autoFocus aria-label="Notiz"
        placeholder="Was fällt dir gerade auf? Was hast du erwartet, was ist passiert?"
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Art des Moments">
        {NOTE_TAGS.map(tag => (
          <button key={tag} type="button" aria-pressed={tags.includes(tag)} onClick={() => setTags(current => (current.includes(tag) ? current.filter(entry => entry !== tag) : [...current, tag]))}
            className={cn('rounded-full border px-2.5 py-1 text-xs', tags.includes(tag) ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground/40')}>{tag}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {voice.state === 'recording' ? (
          <Button type="button" variant="destructive" size="sm" className="gap-1.5" onClick={voice.stop}><Square className="h-3.5 w-3.5" aria-hidden="true" />Aufnahme beenden ({seconds(voice.elapsed)})</Button>
        ) : voice.audio ? (
          <>
            <AudioPlayer blob={voice.audio.blob} />
            <Button type="button" variant="ghost" size="sm" onClick={voice.discard}>Verwerfen</Button>
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!recordingSupported()} onClick={() => void voice.start()}>
            <Mic className="h-4 w-4" aria-hidden="true" />Sprachnotiz aufnehmen
          </Button>
        )}
        {voice.state === 'denied' && <span className="text-xs text-warning">Kein Zugriff aufs Mikrofon – bitte im Browser erlauben.</span>}
        {!recordingSupported() && <span className="text-xs text-muted-foreground">Dieser Browser nimmt nicht auf.</span>}
      </div>
      {inGame && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={attach} onChange={event => setAttach(event.target.checked)} className="mt-1" />
          <span>Speicherpunkt dieses Moments anhängen <span className="text-muted-foreground">– wer die Notiz liest, kann die Welt genau so laden.</span></span>
        </label>
      )}
      {voice.audio && transcription && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={transcribe} onChange={event => setTranscribe(event.target.checked)} className="mt-1" />
          <span>Sprachnotiz transkribieren <span className="text-muted-foreground">(über die OpenAI-Schnittstelle; die Aufnahme bleibt hier)</span></span>
        </label>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!text.trim() && !voice.audio && !tags.length}>Notiz speichern</Button>
        {status && <span role="status" className="text-xs text-muted-foreground">{status}</span>}
      </div>
    </form>
  );
}

const megabytes = (bytes: number) => `${(bytes / 1_000_000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;

/**
 * The notes so far, one file with all of them, and the same as text to paste.
 * The file is built first (recordings and whole save games take a moment), so
 * the download may start after the click has expired; the file therefore also
 * stays as a link to click, and a failure says what went wrong (playtest of
 * October 31: an export left nothing in the downloads and said nothing).
 */
function NoteList({ notes, onChange }: { notes: PlaytestNote[]; onChange: () => void }) {
  const [audio, setAudio] = useState(true);
  const [saves, setSaves] = useState(true);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<{ url: string; name: string; size: number } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  const exportAll = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await notesFileText(notes, { audio, saves });
      const blob = new Blob([text], { type: 'application/json' });
      const made = { url: URL.createObjectURL(blob), name: `mehrheiten-notizen-${new Date().toISOString().slice(0, 10)}.json`, size: blob.size };
      setFile(made);
      const anchor = document.createElement('a');
      anchor.href = made.url;
      anchor.download = made.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setMessage({ ok: true, text: `${made.name} (${megabytes(made.size)}) ist erstellt und sollte in deinen Downloads liegen. Falls nicht: „Datei speichern“.` });
    } catch (error) {
      setMessage({ ok: false, text: `Der Export ist fehlgeschlagen (${(error as Error)?.message ?? 'unbekannter Fehler'}). Ohne Aufnahmen oder Spielstände erneut versuchen – oder die Notizen als Text kopieren.` });
    } finally {
      setBusy(false);
    }
  };
  const copyText = async () => {
    const text = notesAsText(notes);
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setMessage({ ok: true, text: `${notes.length} ${notes.length === 1 ? 'Notiz' : 'Notizen'} als Text kopiert – zum Beispiel in den Chat mit Claude einfügen.` });
    } catch {
      // Without clipboard access the text is shown to copy by hand.
      setManual(text);
      setMessage({ ok: true, text: 'Der Browser erlaubt das Kopieren nicht; den Text unten markieren und kopieren.' });
    }
  };
  if (!notes.length) return <p className="text-sm text-muted-foreground">Noch keine Notizen.</p>;
  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-lg bg-muted/40 p-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={audio} onChange={event => setAudio(event.target.checked)} />mit Sprachaufnahmen</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={saves} onChange={event => setSaves(event.target.checked)} />mit den Spielständen der Momente</label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => void exportAll()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}Alle {notes.length} exportieren
          </Button>
          {file && <a href={file.url} download={file.name} className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"><Download className="h-3.5 w-3.5" aria-hidden="true" />Datei speichern</a>}
          <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => void copyText()}><ClipboardCopy className="h-4 w-4" aria-hidden="true" />Als Text kopieren</Button>
        </div>
        {message && <p role="status" className={message.ok ? 'text-muted-foreground' : 'text-destructive'}>{message.text}</p>}
        {manual && <textarea readOnly value={manual} rows={6} aria-label="Notizen als Text" onFocus={event => event.currentTarget.select()} className="w-full rounded-md border border-input bg-background p-2 font-mono text-[11px]" />}
      </div>
      <ul className="space-y-2">{notes.map(note => (
        <li key={note.id} aria-label={`Notiz vom ${when(note.createdAt)}`} className="rounded-lg border border-border p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-muted-foreground">{when(note.createdAt)} · {[note.context.month, note.context.screen].filter(Boolean).join(' · ')}{note.savePointId ? ' · mit Speicherpunkt' : ''}</p>
            <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label="Notiz löschen" onClick={() => void deleteNote(note.id).then(onChange)}><Trash2 className="h-4 w-4" /></Button>
          </div>
          {note.tags.length > 0 && <p className="mt-1 text-xs font-medium">{note.tags.join(' · ')}</p>}
          <p className="mt-1 text-[11px] text-muted-foreground">{note.synced
            ? <>Gesichert{note.synced.url ? <> als <a href={note.synced.url} target="_blank" rel="noreferrer" className="underline">#{note.synced.issue}</a></> : ` als #${note.synced.issue}`}{needsSync(note) ? ' · Transkript folgt' : ''}</>
            : 'Nur auf diesem Gerät'}</p>
          {note.text && <p className="mt-1 whitespace-pre-wrap">{note.text}</p>}
          {note.transcript && <p className="mt-1 italic text-muted-foreground">„{note.transcript}“</p>}
          {note.audio && <div className="mt-2"><AudioPlayer blob={note.audio} /></div>}
        </li>
      ))}</ul>
    </div>
  );
}

/**
 * Playtest notes (owner, October 28): a button on every screen and Alt+N
 * open a note that keeps its moment — the game, the month, the screen, what
 * had just happened and a save point of it. Notes stay in this browser and are
 * filed as GitHub issues when the server has a token (`lib/feedback/sync.ts`).
 */
export function PlaytestNotes() {
  const shown = useUiPreferences(store => store.playtestNotes);
  const setShown = useUiPreferences(store => store.setPlaytestNotes);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'new' | 'list'>('new');
  const [notes, setNotes] = useState<PlaytestNote[]>([]);
  const refresh = useCallback(() => { if (savesAvailable()) void listNotes().then(setNotes).catch(() => undefined); }, []);
  useEffect(() => { if (open) refresh(); }, [open, refresh]);
  // Notes that could not leave the phone yet go when the page loads and whenever the notes open.
  useEffect(() => {
    if (!savesAvailable()) return;
    let live = true;
    void syncPending().then(sent => { if (live && sent) refresh(); }).catch(() => undefined);
    return () => { live = false; };
  }, [open, refresh]);
  const screen = useScreenStore(store => store.screen);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.altKey && event.code === 'KeyN') { event.preventDefault(); setTab('new'); setOpen(true); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      {shown && (
        <button type="button" onClick={() => { setTab('new'); setOpen(true); }} title="Playtest-Notiz (Alt+N): ein Gedanke, eine Sprachnotiz, mit dem Moment"
          // On the start page the tab would cover the names under the vote: there it sits higher, over the figures.
          className={cn('fixed left-0 z-40 flex -translate-y-1/2 items-center gap-1 rounded-r-md border border-l-0 border-border bg-card/95 px-0.5 py-2 text-[11px] font-medium text-muted-foreground shadow-md backdrop-blur transition-colors [writing-mode:vertical-rl] hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary', screen === 'Startseite' ? 'top-[52%]' : 'top-[76%]')}>
          <MessageSquarePlus className="h-3.5 w-3.5 rotate-90" aria-hidden="true" />Notiz
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Playtest-Notiz</DialogTitle>
            <DialogDescription>Ein Gedanke im Moment – geschrieben oder gesprochen. Die Notiz merkt sich, wo du im Spiel stehst.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-1 rounded-lg bg-muted/60 p-1 text-sm" role="tablist" aria-label="Notizen">
            <button type="button" role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')} className={cn('flex-1 rounded-md px-2 py-1', tab === 'new' && 'bg-card shadow-sm')}>Neue Notiz</button>
            <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')} className={cn('flex-1 rounded-md px-2 py-1', tab === 'list' && 'bg-card shadow-sm')}>Alle Notizen ({notes.length})</button>
          </div>
          {tab === 'new' ? <NewNote onSaved={refresh} /> : <NoteList notes={notes} onChange={refresh} />}
          <p className="text-xs text-muted-foreground">
            {shown ? <button type="button" className="underline" onClick={() => setShown(false)}>Knopf ausblenden</button> : <button type="button" className="underline" onClick={() => setShown(true)}>Knopf wieder einblenden</button>} · Alt+N öffnet Notizen jederzeit.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
