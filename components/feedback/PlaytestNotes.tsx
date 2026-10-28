"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Mic, MessageSquarePlus, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useGameStore } from '@/lib/store/gameStore';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { useScreenStore } from '@/lib/feedback/screen';
import { deleteNote, listNotes, NOTE_TAGS, noteContext, notesFileText, putNote, type PlaytestNote } from '@/lib/feedback/notes';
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
    setStatus('Notiz gespeichert.');
    setText(''); setTags([]); voice.discard();
    onSaved();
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
        await putNote({ ...note, transcript: answer.text, transcriptBy: answer.model });
        setStatus('Notiz gespeichert und transkribiert.');
        onSaved();
      } else setStatus('Notiz gespeichert; die Transkription gelang nicht (die Aufnahme bleibt erhalten).');
    }
  };

  return (
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>
      <p className="text-xs text-muted-foreground">Moment: {[context.month, context.screen].filter(Boolean).join(' · ')}{context.party ? ` · ${context.party}` : ''}</p>
      <textarea value={text} onChange={event => setText(event.target.value)} rows={4} autoFocus aria-label="Notiz"
        placeholder="Was fällt Ihnen gerade auf? Was haben Sie erwartet, was ist passiert?"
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

/** The notes so far, and one file with all of them. */
function NoteList({ notes, onChange }: { notes: PlaytestNote[]; onChange: () => void }) {
  const [audio, setAudio] = useState(true);
  const [saves, setSaves] = useState(true);
  const exportAll = async () => {
    const text = await notesFileText(notes, { audio, saves });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mehrheiten-notizen-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (!notes.length) return <p className="text-sm text-muted-foreground">Noch keine Notizen.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 p-2 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={audio} onChange={event => setAudio(event.target.checked)} />mit Sprachaufnahmen</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={saves} onChange={event => setSaves(event.target.checked)} />mit den Spielständen der Momente</label>
        <Button size="sm" variant="outline" className="ml-auto gap-1.5" onClick={() => void exportAll()}><Download className="h-4 w-4" aria-hidden="true" />Alle {notes.length} exportieren</Button>
      </div>
      <ul className="space-y-2">{notes.map(note => (
        <li key={note.id} aria-label={`Notiz vom ${when(note.createdAt)}`} className="rounded-lg border border-border p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-muted-foreground">{when(note.createdAt)} · {[note.context.month, note.context.screen].filter(Boolean).join(' · ')}{note.savePointId ? ' · mit Speicherpunkt' : ''}</p>
            <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label="Notiz löschen" onClick={() => void deleteNote(note.id).then(onChange)}><Trash2 className="h-4 w-4" /></Button>
          </div>
          {note.tags.length > 0 && <p className="mt-1 text-xs font-medium">{note.tags.join(' · ')}</p>}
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
 * had just happened and a save point of it. Notes stay in this browser until
 * exported as one file for whoever evaluates the playtest.
 */
export function PlaytestNotes() {
  const shown = useUiPreferences(store => store.playtestNotes);
  const setShown = useUiPreferences(store => store.setPlaytestNotes);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'new' | 'list'>('new');
  const [notes, setNotes] = useState<PlaytestNote[]>([]);
  const refresh = useCallback(() => { if (savesAvailable()) void listNotes().then(setNotes).catch(() => undefined); }, []);
  useEffect(() => { if (open) refresh(); }, [open, refresh]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.altKey && event.code === 'KeyN') { event.preventDefault(); setTab('new'); setOpen(true); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      {shown && (
        <button type="button" onClick={() => { setTab('new'); setOpen(true); }} title="Playtest-Notiz (Alt+N): ein Gedanke, eine Sprachnotiz, mit dem Moment"
          className="fixed left-0 top-[76%] z-40 flex -translate-y-1/2 items-center gap-1 rounded-r-md border border-l-0 border-border bg-card/95 px-0.5 py-2 text-[11px] font-medium text-muted-foreground shadow-md backdrop-blur transition-colors [writing-mode:vertical-rl] hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
          <MessageSquarePlus className="h-3.5 w-3.5 rotate-90" aria-hidden="true" />Notiz
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Playtest-Notiz</DialogTitle>
            <DialogDescription>Ein Gedanke im Moment – geschrieben oder gesprochen. Die Notiz merkt sich, wo Sie im Spiel stehen.</DialogDescription>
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
