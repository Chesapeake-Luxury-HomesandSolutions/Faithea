// Voice for Faithea: the visitor's microphone in, her spoken answers out.

// ---------- turning an answer into speakable text ----------
// Tables are read row by row ("Lob, every 6 to 8 weeks."), without the header row.
function tablesToSpeech(md: string): string {
  const lines = md.split('\n'), out: string[] = [];
  const isRow = (l: string) => /^\|.*\|$/.test(l.trim());
  const isRule = (l: string) => /^\|?[\s\x3a|-]+\|?$/.test(l.trim()) && l.includes('-');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!isRow(l)) { out.push(l); continue; }
    if (isRule(l)) continue;
    if (isRule(lines[i + 1] ?? '')) { i++; continue; }
    const cells = l.trim().slice(1, -1).split('|').map((c) => c.trim()).filter(Boolean);
    if (cells.length) out.push(cells.join(', ') + '.');
  }
  return out.join('\n');
}

export function speechText(markdown: string): string {
  return tablesToSpeech(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+(.*)$/gm, '$1.')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+•]\s+/gm, '')
    .replace(/^\s*(\d+)[.)]\s+/gm, '$1. ')
    .replace(/\|/g, ', ')
    .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
    .replace(/(\d)-(\d+)(\s+(?:weeks?|days?|months?|minutes?|hours?|years?|inches|times|percent|%))/gi, '$1 to $2$3')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(\S.*?\S|\S)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/[*_#>]/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/([^.!?\x3a;,\n])\n/g, '$1.\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// Sentences grouped into pieces small enough to start quickly: the first piece is short.
export function speechPieces(text: string, firstMax = 170, max = 320): string[] {
  const sentences = text.replace(/\n+/g, ' ').match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    const limit = out.length === 0 ? firstMax : max;
    if (cur && (cur + ' ' + s).length > limit) { out.push(cur); cur = s; }
    else cur = cur ? cur + ' ' + s : s;
    while (cur.length > max) {
      const cut = cur.lastIndexOf(' ', max);
      out.push(cur.slice(0, cut > 40 ? cut : max));
      cur = cur.slice(cut > 40 ? cut + 1 : max);
    }
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- her voice ----------
const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

type SpeakerState = { id: string | null; playing: boolean };

export class Speaker {
  private el: HTMLAudioElement | null = null;
  private session = 0;
  private id: string | null = null;
  private queue: string[] = [];
  private audio: Array<Promise<string | null>> = [];
  private finished = true;
  private running = false;
  private listeners = new Set<(s: SpeakerState) => void>();
  state: SpeakerState = { id: null, playing: false };

  onChange(fn: (s: SpeakerState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private set(s: SpeakerState) {
    this.state = s;
    this.listeners.forEach((fn) => fn(s));
  }
  private element(): HTMLAudioElement {
    if (!this.el) {
      this.el = new Audio();
      this.el.preload = 'auto';
      this.el.setAttribute('playsinline', '');
    }
    return this.el;
  }
  // Call from a tap or click: phones only let a page play sound that a tap started.
  unlock() {
    const el = this.element();
    if (this.running) return;
    el.src = SILENT_WAV;
    el.play().catch(() => { /* fine: some browsers need no unlocking */ });
  }
  private fetchAudio(text: string, session: number): Promise<string | null> {
    return fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
      .then(async (r) => (r.ok && session === this.session ? URL.createObjectURL(await r.blob()) : null))
      .catch(() => null);
  }
  // Start saying something new (stops anything she was saying).
  start(id: string, pieces: string[], more = false) {
    this.stop();
    this.session++;
    this.id = id;
    this.queue = [];
    this.audio = [];
    this.finished = !more;
    this.set({ id, playing: true });
    this.add(id, pieces, more);
  }
  // Add more pieces to what she is saying now, for answers that are still arriving.
  add(id: string, pieces: string[], more = false) {
    if (id !== this.id) return;
    const session = this.session;
    for (const p of pieces) {
      this.queue.push(p);
      // fetch the first two ahead, the rest as she reaches them
      if (this.audio.length < 2 || this.queue.length - this.audio.length <= 1) this.audio.push(this.fetchAudio(p, session));
    }
    this.finished = !more;
    if (!this.running) void this.run(session);
  }
  finish(id: string) {
    if (id !== this.id) return;
    this.finished = true;
    if (!this.running && this.queue.length === 0) this.set({ id: null, playing: false });
  }
  private async run(session: number) {
    this.running = true;
    const el = this.element();
    while (session === this.session) {
      if (this.queue.length === 0) {
        if (this.finished) break;
        await new Promise((r) => setTimeout(r, 120));
        continue;
      }
      while (this.audio.length < Math.min(this.queue.length, 2)) this.audio.push(this.fetchAudio(this.queue[this.audio.length], session));
      const url = await this.audio[0];
      if (session !== this.session) { if (url) URL.revokeObjectURL(url); break; }
      this.queue.shift();
      this.audio.shift();
      if (this.queue.length > this.audio.length) this.audio.push(this.fetchAudio(this.queue[this.audio.length], session));
      if (!url) continue;
      await new Promise<void>((resolve) => {
        const done = () => { el.onended = null; el.onerror = null; URL.revokeObjectURL(url); resolve(); };
        el.onended = done;
        el.onerror = done;
        el.src = url;
        el.play().catch(done);
      });
    }
    this.running = false;
    if (session === this.session) this.set({ id: null, playing: false });
  }
  stop() {
    this.session++;
    this.queue = [];
    this.audio = [];
    this.finished = true;
    if (this.el) { this.el.pause(); this.el.onended = null; this.el.onerror = null; }
    this.id = null;
    if (this.state.playing) this.set({ id: null, playing: false });
  }
}

// ---------- the visitor's microphone ----------
export const canRecord = (): boolean =>
  typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

function pickType(): string {
  for (const t of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch { /* keep looking */ }
  }
  return '';
}

export type RecordingResult = { blob: Blob; spoke: boolean };

export class Recorder {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private ctx: AudioContext | null = null;
  private chunks: Blob[] = [];
  private timer = 0;
  private resolveDone: ((r: RecordingResult | null) => void) | null = null;
  private spoke = false;
  onLevel: (level: number) => void = () => {};

  // Starts listening. Resolves when the visitor stops talking, taps stop, or after 45 seconds.
  // (A promise inside an object: an async function cannot hand back a promise unresolved.)
  async start(): Promise<{ done: Promise<RecordingResult | null> }> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const type = pickType();
    this.rec = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
    this.chunks = [];
    this.spoke = false;
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    const done = new Promise<RecordingResult | null>((resolve) => { this.resolveDone = resolve; });
    this.rec.onstop = () => {
      const blob = new Blob(this.chunks, { type: this.rec?.mimeType || type || 'audio/webm' });
      this.cleanup();
      this.resolveDone?.({ blob, spoke: this.spoke });
      this.resolveDone = null;
    };
    this.rec.start(250);
    // listen for the end of the question: 1.6 s of quiet after speaking
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      void this.ctx.resume();
      const src = this.ctx.createMediaStreamSource(this.stream);
      const an = this.ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      const started = performance.now(), hist: number[] = [];
      let lastVoice = started, voicedFor = 0, prev = started;
      const tick = () => {
        if (!this.rec || this.rec.state !== 'recording') return;
        an.getFloatTimeDomainData(buf);
        let e = 0;
        for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
        const rms = Math.sqrt(e / buf.length), now = performance.now();
        // the background level: the quieter moments heard so far
        hist.push(rms);
        if (hist.length > 120) hist.shift();
        const floor = [...hist].sort((p, q) => p - q)[Math.floor(hist.length * 0.15)] || 0.004;
        const loud = rms > Math.max(0.012, floor * 2.5);
        if (loud) { voicedFor += now - prev; lastVoice = now; if (voicedFor > 250) this.spoke = true; }
        prev = now;
        this.onLevel(Math.min(1, rms * 12));
        const quiet = now - lastVoice;
        if ((this.spoke && quiet > 1600) || (!this.spoke && now - started > 8000) || now - started > 45000) this.stop();
        else this.timer = window.setTimeout(tick, 80);
      };
      tick();
    } catch {
      this.timer = window.setTimeout(() => this.stop(), 30000);
      this.spoke = true;
    }
    return { done };
  }
  stop() {
    if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
  }
  cancel() {
    this.resolveDone?.(null);
    this.resolveDone = null;
    if (this.rec && this.rec.state !== 'inactive') { this.rec.onstop = () => this.cleanup(); this.rec.stop(); }
    else this.cleanup();
  }
  private cleanup() {
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.onLevel(0);
  }
}

export async function transcribeAudio(blob: Blob): Promise<string> {
  const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': blob.type.split(';')[0] || 'audio/webm' }, body: blob });
  const data = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!r.ok) throw new Error(data.error || 'I could not hear that clearly. Please try again.');
  return (data.text || '').trim();
}
