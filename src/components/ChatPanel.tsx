import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type FileUIPart, type UIMessage } from 'ai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowUp, ImagePlus, Loader2, MapPin, Mic, RotateCcw, Search, Square, Volume2, X, ExternalLink } from 'lucide-react';
import { onOpenChat } from '../lib/chatBus';
import { STATES, savedState, saveState } from '../lib/states';
import { Recorder, Speaker, canRecord, speechPieces, speechText, transcribeAudio, type RecordingResult } from '../lib/voice';

function micError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Your microphone is blocked. Allow it for this site in your browser settings, then tap the mic again.';
  if (name === 'NotFoundError') return 'I could not find a microphone on this device.';
  return 'Your microphone could not start. Please try again.';
}
const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('\n');

const STORE = 'faithea-chat-v1';

const SUGGESTIONS = [
  'What haircut suits a round face?',
  'How do I fix brassy highlights?',
  'How long should knotless braids stay in?',
  'What do I need for a cosmetology license in my state?',
  'Gel, dip or acrylic for weak nails?',
  'Help me price a silk press',
  'Wedding hair ideas for curly hair',
  'Is it safe to color my hair while pregnant?',
];

function loadMessages(): UIMessage[] {
  try {
    const raw = localStorage.getItem(STORE);
    const list = raw ? (JSON.parse(raw) as UIMessage[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function storeMessages(messages: UIMessage[]): void {
  try {
    const slim = messages.slice(-30).map((m) => ({
      ...m,
      parts: m.parts
        .filter((p) => p.type === 'text' || p.type === 'file' || p.type === 'source-url')
        .map((p) => (p.type === 'file' ? { type: 'text' as const, text: '📷 Photo shared' } : p)),
    }));
    localStorage.setItem(STORE, JSON.stringify(slim));
  } catch {
    /* storage full or unavailable: the chat still works */
  }
}

async function toImagePart(file: File): Promise<FileUIPart> {
  const max = 1024;
  const draw = (src: CanvasImageSource, w: number, h: number) => {
    const s = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * s);
    c.height = Math.round(h * s);
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  };
  let url: string;
  try {
    const bmp = await createImageBitmap(file);
    url = draw(bmp, bmp.width, bmp.height);
  } catch {
    url = await new Promise<string>((resolve, reject) => {
      const img = new Image();
      const obj = URL.createObjectURL(file);
      img.onload = () => {
        try { resolve(draw(img, img.naturalWidth, img.naturalHeight)); } catch (e) { reject(e); } finally { URL.revokeObjectURL(obj); }
      };
      img.onerror = () => { URL.revokeObjectURL(obj); reject(new Error('image')); };
      img.src = obj;
    });
  }
  return { type: 'file', mediaType: 'image/jpeg', url, filename: file.name || 'photo.jpg' };
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="chat-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) =>
            href && /^https?:\/\//.test(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
            ) : (
              <span>{children}</span>
            ),
          img: () => null,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

type SearchPart = { type: string; state?: string; input?: { query?: string | string[] }; output?: { results?: Array<{ title?: string; url?: string }> } };

function SearchNote({ part }: { part: SearchPart }) {
  const q = part.input?.query;
  const query = Array.isArray(q) ? q[0] : q;
  const results = (part.output?.results || []).filter((r) => r.url && /^https:\/\//.test(r.url)).slice(0, 4);
  const done = part.state === 'output-available';
  if (part.state === 'output-error') return null;
  return (
    <div className="mb-2 rounded-2xl border border-[#D7E2EA]/10 bg-white/[0.03] px-3 py-2 text-xs text-[#D7E2EA]/70">
      <div className="flex items-center gap-1.5">
        <Search size={12} className={done ? '' : 'animate-pulse'} />
        <span className="truncate">{done ? 'Checked sources' : 'Checking sources'}{query ? `: ${query}` : '…'}</span>
      </div>
      {done && results.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {results.map((r, i) => {
            let host = '';
            try { host = new URL(r.url as string).hostname.replace(/^www\./, ''); } catch { /* skip */ }
            return (
              <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-[180px] items-center gap-1 truncate rounded-full border border-[#D7E2EA]/15 px-2 py-0.5 hover:border-[#D7E2EA]/40" title={r.title}>
                <span className="truncate">{host}</span>
                <ExternalLink size={10} className="flex-none" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

function errorText(error: Error | undefined): string {
  if (!error) return '';
  const raw = error.message || '';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') return parsed.error;
  } catch { /* not JSON */ }
  if (raw && raw.length < 160 && !/fetch|network|status/i.test(raw)) return raw;
  return 'I could not reach my brain just now. Check your connection and try again.';
}

export default function ChatPanel() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<FileUIPart[]>([]);
  const [stateCode, setStateCode] = useState(savedState());
  const [busyFiles, setBusyFiles] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<string | null>(null);

  const transport = useMemo(() => new DefaultChatTransport<UIMessage>({ api: '/api/chat' }), []);
  const initial = useMemo(() => loadMessages(), []);
  const { messages, sendMessage, status, stop, error, setMessages, clearError, regenerate } = useChat({ id: 'faithea', messages: initial, transport });
  const busy = status === 'submitted' || status === 'streaming';

  // voice: her spoken answers, and the visitor's microphone
  const speaker = useMemo(() => new Speaker(), []);
  const recorder = useRef<Recorder | null>(null);
  const [voice, setVoice] = useState<'idle' | 'listening' | 'hearing'>('idle');
  const [level, setLevel] = useState(0);
  const [voiceNote, setVoiceNote] = useState('');
  const [speaking, setSpeaking] = useState<string | null>(null);
  const micOk = useMemo(() => canRecord(), []);
  // after a spoken question, she answers out loud: sentences are spoken as they arrive
  const talkBack = useRef<{ id: string | null; said: number } | null>(null);
  useEffect(() => speaker.onChange((s) => setSpeaking(s.playing ? s.id : null)), [speaker]);

  const send = (text: string, withFiles: FileUIPart[] = [], byVoice = false) => {
    const t = text.trim();
    if ((!t && !withFiles.length) || busy) return;
    clearError();
    speaker.stop();
    talkBack.current = byVoice ? { id: null, said: 0 } : null;
    const body = { state: stateCode || undefined };
    if (withFiles.length) sendMessage({ text: t || 'What do you think?', files: withFiles }, { body });
    else sendMessage({ text: t }, { body });
    setInput('');
    setFiles([]);
  };

  const listen = async () => {
    if (voice === 'listening') { recorder.current?.stop(); return; }
    if (voice !== 'idle' || busy) return;
    setVoiceNote('');
    speaker.stop();
    speaker.unlock();
    const r = new Recorder();
    r.onLevel = setLevel;
    recorder.current = r;
    let done: Promise<RecordingResult | null>;
    try {
      ({ done } = await r.start());
    } catch (e) {
      recorder.current = null;
      setVoiceNote(micError(e));
      return;
    }
    setVoice('listening');
    const result = await done;
    recorder.current = null;
    if (!result) { setVoice('idle'); return; }
    if (!result.spoke) { setVoice('idle'); setVoiceNote("I didn't hear anything. Tap the mic and ask me again."); return; }
    setVoice('hearing');
    try {
      const text = await transcribeAudio(result.blob);
      setVoice('idle');
      if (!text) { setVoiceNote("I didn't catch that. Tap the mic and try again."); return; }
      send(text, files, true);
    } catch (e) {
      setVoice('idle');
      setVoiceNote((e as Error).message);
    }
  };

  const toggleSpeak = (id: string, text: string) => {
    if (speaking === id) { speaker.stop(); talkBack.current = null; return; }
    talkBack.current = null;
    speaker.unlock();
    speaker.start(id, speechPieces(speechText(text)));
  };

  useEffect(() => {
    const tb = talkBack.current;
    const lastMsg = messages[messages.length - 1];
    if (!tb || !lastMsg || lastMsg.role !== 'assistant' || status === 'submitted') return;
    const full = speechText(textOf(lastMsg));
    const streaming = status === 'streaming';
    let upto = full.length;
    if (streaming) {
      const m = full.slice(tb.said).match(/^[\s\S]*[.!?\x3a](?=\s)/);
      upto = m ? tb.said + m[0].length : tb.said;
    }
    if (upto > tb.said) {
      const pieces = speechPieces(full.slice(tb.said, upto), tb.said === 0 ? 170 : 320);
      if (tb.id !== lastMsg.id) { tb.id = lastMsg.id; speaker.start(lastMsg.id, pieces, streaming); }
      else speaker.add(lastMsg.id, pieces, streaming);
      tb.said = upto;
    }
    if (!streaming) {
      if (tb.id) speaker.finish(tb.id);
      talkBack.current = null;
    }
  }, [messages, status, speaker]);

  useEffect(() => {
    if (open) return;
    speaker.stop();
    recorder.current?.cancel();
    recorder.current = null;
    setVoice('idle');
    setVoiceNote('');
  }, [open, speaker]);

  useEffect(() => {
    if (!voiceNote) return;
    const t = setTimeout(() => setVoiceNote(''), 7000);
    return () => clearTimeout(t);
  }, [voiceNote]);

  // open from anywhere on the page, optionally with a question
  useEffect(
    () =>
      onOpenChat(({ prompt, send: autoSend }) => {
        setOpen(true);
        if (prompt && autoSend) pending.current = prompt;
        else if (prompt) {
          setInput(prompt);
          setTimeout(() => {
            const el = textRef.current;
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }, 350);
        } else setTimeout(() => textRef.current?.focus(), 350);
      }),
    [],
  );
  useEffect(() => {
    if (open && pending.current && !busy) {
      const p = pending.current;
      pending.current = null;
      send(p);
    }
  });

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const on = (e: Event) => setStateCode((e as CustomEvent<string>).detail || '');
    window.addEventListener('faithea:state', on);
    return () => window.removeEventListener('faithea:state', on);
  }, []);

  useEffect(() => {
    if (status === 'ready' || status === 'error') storeMessages(messages);
  }, [status, messages]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: busy ? 'auto' : 'smooth' });
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    if (window.innerWidth < 768) document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }, [input, open]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input, files);
    }
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || !list.length) return;
    setBusyFiles(true);
    try {
      const picked = Array.from(list).filter((f) => f.type.startsWith('image/')).slice(0, 3 - files.length);
      const parts = await Promise.all(picked.map((f) => toImagePart(f).catch(() => null)));
      setFiles((prev) => [...prev, ...(parts.filter(Boolean) as FileUIPart[])].slice(0, 3));
    } finally {
      setBusyFiles(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const newChat = () => {
    if (busy) stop();
    speaker.stop();
    talkBack.current = null;
    setMessages([]);
    clearError();
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
    setTimeout(() => textRef.current?.focus(), 50);
  };

  const last = messages[messages.length - 1];
  const waiting = status === 'submitted' || (status === 'streaming' && last?.role === 'assistant' && !last.parts.some((p) => p.type === 'text' && p.text.trim()));

  return (
    <>
      <AnimatePresence>
        {!open && pastHero && (
          <motion.button
            type="button"
            key="fab"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => { setOpen(true); setTimeout(() => textRef.current?.focus(), 350); }}
            className="contact-btn fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full py-2 pl-2 pr-5 text-sm font-medium uppercase tracking-widest text-white shadow-2xl md:bottom-8 md:right-8"
            style={{ background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)', outline: '2px solid white', outlineOffset: '-3px' }}
            aria-label="Chat with Faithea"
          >
            <img src="/faithea/640/rest.webp" alt="" className="h-9 w-9 rounded-full bg-black/40 object-cover" style={{ objectPosition: '50% 35%' }} />
            Ask
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="shade"
              className="fixed inset-0 z-40 hidden bg-black/50 backdrop-blur-[2px] md:block"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              key="panel"
              role="dialog"
              aria-modal="true"
              aria-label="Chat with Faithea"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
              className="fixed inset-0 z-50 flex flex-col bg-[#0E0E10] md:inset-y-0 md:left-auto md:right-0 md:w-[480px] md:border-l md:border-[#D7E2EA]/10"
              style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
              <header className="flex items-center gap-3 border-b border-[#D7E2EA]/10 px-4 py-3">
                <img src="/faithea/640/rest.webp" alt="" className="h-11 w-11 rounded-full bg-[#1b1b1f] object-cover" style={{ objectPosition: '50% 35%' }} />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-semibold uppercase leading-none tracking-wide text-white">Faithea</div>
                  <div className="mt-1 text-xs text-[#D7E2EA]/60">
                    {voice === 'listening' ? 'Listening…' : voice === 'hearing' ? 'Listening…' : speaking ? 'Speaking…' : busy ? 'Thinking…' : 'AI cosmetologist'}
                  </div>
                </div>
                {messages.length > 0 && (
                  <button type="button" onClick={newChat} className="rounded-full p-2 text-[#D7E2EA]/70 hover:bg-white/5 hover:text-white" aria-label="New chat" title="New chat">
                    <RotateCcw size={19} />
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 text-[#D7E2EA]/70 hover:bg-white/5 hover:text-white" aria-label="Close chat">
                  <X size={22} />
                </button>
              </header>

              <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
                {messages.length === 0 && (
                  <div className="flex flex-col gap-5">
                    <div>
                      <div className="hero-heading text-4xl font-black uppercase leading-none">Hi, I&apos;m Faithea</div>
                      <p className="mt-3 font-light leading-relaxed text-[#D7E2EA]/80">
                        Ask me anything about hair, color, skin, nails, makeup, sanitation, licensing or running your chair. Add a photo if you want my eyes on it.
                      </p>
                      {micOk && (
                        <p className="mt-2 flex items-center gap-2 text-sm text-[#D7E2EA]/60">
                          <Mic size={15} /> Tap the mic to ask out loud, and I&apos;ll answer out loud too.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button key={s} type="button" onClick={() => send(s)} className="rounded-2xl border border-[#D7E2EA]/20 px-3.5 py-2 text-left text-sm text-[#D7E2EA] transition-colors hover:border-[#D7E2EA]/60 hover:bg-white/5">
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-4">
                  {messages.map((m) => {
                    const sources = m.parts.filter((p): p is Extract<typeof p, { type: 'source-url' }> => p.type === 'source-url');
                    if (m.role === 'user') {
                      return (
                        <div key={m.id} className="flex flex-col items-end gap-2">
                          {m.parts.map((p, i) =>
                            p.type === 'file' && p.mediaType.startsWith('image/') ? (
                              <img key={i} src={p.url} alt="Shared photo" className="max-h-48 max-w-[70%] rounded-2xl object-cover" />
                            ) : p.type === 'text' ? (
                              <div key={i} className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md px-4 py-2.5 text-[15px] leading-relaxed text-white" style={{ background: 'linear-gradient(123deg, #3a0a40 0%, #5b1a7a 60%, #6b2a1a 100%)' }}>
                                {p.text}
                              </div>
                            ) : null,
                          )}
                        </div>
                      );
                    }
                    const said = textOf(m).trim();
                    const live = busy && m.id === last?.id;
                    return (
                      <div key={m.id} className="flex flex-col items-start">
                        <div className="max-w-full rounded-3xl rounded-bl-md bg-white/[0.04] px-4 py-3 text-[15px] leading-relaxed text-[#D7E2EA]">
                          {m.parts.map((p, i) => {
                            if (p.type === 'text') return <Markdown key={i} text={p.text} />;
                            if (p.type.startsWith('tool-')) return <SearchNote key={i} part={p as unknown as SearchPart} />;
                            return null;
                          })}
                          {sources.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#D7E2EA]/10 pt-2.5">
                              {sources.slice(0, 6).map((s, i) => {
                                let host = s.title || s.url;
                                try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch { /* keep */ }
                                return /^https:\/\//.test(s.url) ? (
                                  <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-[#D7E2EA]/15 px-2 py-0.5 text-xs text-[#D7E2EA]/70 hover:border-[#D7E2EA]/40">
                                    {host} <ExternalLink size={10} />
                                  </a>
                                ) : null;
                              })}
                            </div>
                          )}
                        </div>
                        {said && (!live || speaking === m.id) && (
                          <button
                            type="button"
                            onClick={() => toggleSpeak(m.id, said)}
                            className="ml-1 mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-[#D7E2EA]/60 hover:bg-white/5 hover:text-white"
                            aria-label={speaking === m.id ? 'Stop Faithea speaking' : 'Hear Faithea say this'}
                          >
                            {speaking === m.id ? (
                              <>
                                <Square size={10} fill="currentColor" /> Stop
                                <span className="speaking-bars" aria-hidden="true"><i /><i /><i /></span>
                              </>
                            ) : (
                              <>
                                <Volume2 size={14} /> Listen
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {waiting && (
                    <div className="flex items-center gap-1.5 self-start rounded-3xl rounded-bl-md bg-white/[0.04] px-4 py-3.5" aria-label="Faithea is typing">
                      <span className="typing-dot h-2 w-2 rounded-full bg-[#D7E2EA]" />
                      <span className="typing-dot h-2 w-2 rounded-full bg-[#D7E2EA]" />
                      <span className="typing-dot h-2 w-2 rounded-full bg-[#D7E2EA]" />
                    </div>
                  )}

                  {error && (
                    <div className="flex flex-col items-start gap-2 rounded-2xl border border-[#BE4C00]/40 bg-[#BE4C00]/10 px-4 py-3 text-sm text-[#ffd7c2]">
                      <span>{errorText(error)}</span>
                      <button type="button" onClick={() => { clearError(); regenerate(); }} className="rounded-full border border-[#ffd7c2]/40 px-3 py-1 text-xs uppercase tracking-widest hover:bg-white/5">
                        Try again
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-[#D7E2EA]/10 px-3 pb-3 pt-2.5">
                {voiceNote && (
                  <div className="mb-2 rounded-2xl border border-[#BE4C00]/30 bg-[#BE4C00]/10 px-3 py-2 text-xs text-[#ffd7c2]" role="status">
                    {voiceNote}
                  </div>
                )}
                {files.length > 0 && (
                  <div className="mb-2 flex gap-2 px-1">
                    {files.map((f, i) => (
                      <div key={i} className="relative">
                        <img src={f.url} alt="Photo to send" className="h-16 w-16 rounded-xl object-cover" />
                        <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute -right-1.5 -top-1.5 rounded-full bg-black p-0.5 text-white ring-1 ring-white/40" aria-label="Remove photo">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-end gap-2 rounded-[26px] border border-[#D7E2EA]/20 bg-white/[0.03] p-1.5 focus-within:border-[#D7E2EA]/50">
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={busyFiles || files.length >= 3} className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-[#D7E2EA]/70 hover:bg-white/5 hover:text-white disabled:opacity-40" aria-label="Add a photo" title="Add a photo">
                    <ImagePlus size={20} />
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
                  <textarea
                    ref={textRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={
                      voice === 'listening' ? 'Listening… tap ■ to finish' : voice === 'hearing' ? 'Writing down what you said…' : files.length ? 'Ask about your photo…' : 'Ask Faithea anything…'
                    }
                    readOnly={voice !== 'idle'}
                    className="max-h-[140px] min-h-[40px] flex-1 resize-none bg-transparent px-1 py-2.5 text-[16px] leading-snug text-white placeholder:text-[#D7E2EA]/40 focus:outline-none"
                    aria-label="Your question"
                  />
                  {micOk && !input.trim() && !busy && (
                    <button
                      type="button"
                      onClick={listen}
                      disabled={voice === 'hearing'}
                      className={`relative flex h-10 w-10 flex-none items-center justify-center rounded-full disabled:opacity-60 ${
                        voice === 'listening' ? 'bg-[#e0245e] text-white' : 'text-[#D7E2EA]/80 hover:bg-white/5 hover:text-white'
                      }`}
                      aria-label={voice === 'listening' ? 'Stop listening' : 'Ask out loud'}
                      title={voice === 'listening' ? 'Stop listening' : 'Ask out loud'}
                    >
                      {voice === 'listening' && (
                        <span
                          className="absolute inset-0 rounded-full bg-[#e0245e]/45"
                          style={{ transform: `scale(${1 + level * 0.7})`, transition: 'transform 90ms linear' }}
                          aria-hidden="true"
                        />
                      )}
                      {voice === 'hearing' ? (
                        <Loader2 size={19} className="relative animate-spin" />
                      ) : voice === 'listening' ? (
                        <Square size={14} fill="currentColor" className="relative" />
                      ) : (
                        <Mic size={20} className="relative" />
                      )}
                    </button>
                  )}
                  {busy ? (
                    <button type="button" onClick={() => stop()} className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white text-black" aria-label="Stop">
                      <Square size={14} fill="currentColor" />
                    </button>
                  ) : input.trim() || files.length || !micOk ? (
                    <button
                      type="button"
                      onClick={() => send(input, files)}
                      disabled={!input.trim() && !files.length}
                      className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-white disabled:opacity-40"
                      style={{ background: 'linear-gradient(123deg, #B600A8 20%, #7621B0 70%, #BE4C00 100%)' }}
                      aria-label="Send"
                    >
                      <ArrowUp size={20} />
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 px-2">
                  <label className="flex items-center gap-1 text-xs text-[#D7E2EA]/60">
                    <MapPin size={13} />
                    <select
                      value={stateCode}
                      onChange={(e) => { setStateCode(e.target.value); saveState(e.target.value); }}
                      className="max-w-[150px] bg-transparent text-[#D7E2EA]/80 outline-none [&>option]:bg-[#141416]"
                      aria-label="Your state, for law and license questions"
                    >
                      <option value="">Your state</option>
                      {STATES.map(([c, name]) => (
                        <option key={c} value={c}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <span className="text-right text-[11px] leading-tight text-[#D7E2EA]/40">AI can make mistakes. Confirm laws with your state board.</span>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
