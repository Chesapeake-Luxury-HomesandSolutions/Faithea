import { experimental_generateSpeech as generateSpeech } from 'ai';
import { gateway } from '@ai-sdk/gateway';
import { MPEGDecoder } from 'mpg123-decoder';

// TEMPORARY: reads one fixed sentence in each candidate voice, so the voices can be compared with
// Faithea's real voice. Only these candidates and this sentence, one request at a time, at most 150 a day.
//   ?c=<id>        the candidate's audio, to listen to
//   ?batch=<0..5>  six candidates measured: pitch and vocal-tract resonances (formants), as JSON
// Remove once her voice is chosen.

const TEXT =
  "Hey love, I'm Faithea. Balayage is a hand-painted lightening technique, so your color grows out soft and natural. " +
  'If you want low maintenance, ask your stylist for a lived-in balayage and a gloss every six to eight weeks.';

type Candidate = { model: string; voice: string; format: string; instructions?: string };
const GEMINI = 'google/gemini-3.8-flash-lite-tts';
const CANDIDATES: Record<string, Candidate> = {
  'openai-nova': { model: 'openai/tts-1-hd', voice: 'nova', format: 'wav' },
  'openai-shimmer': { model: 'openai/tts-1-hd', voice: 'shimmer', format: 'wav' },
  'openai-alloy': { model: 'openai/tts-1-hd', voice: 'alloy', format: 'wav' },
  'mai-harper': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Harper', format: 'mp3' },
  'mai-iris': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Iris', format: 'mp3' },
  'mai-olivia': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Olivia', format: 'mp3' },
  'grok-ara': { model: 'spacexai/grok-tts', voice: 'ara', format: 'wav' },
  'grok-eve': { model: 'spacexai/grok-tts', voice: 'eve', format: 'wav' },
  'grok-sal': { model: 'spacexai/grok-tts', voice: 'sal', format: 'wav' },
};
for (const v of ['Zephyr', 'Kore', 'Leda', 'Aoede', 'Callirrhoe', 'Autonoe', 'Despina', 'Erinome', 'Laomedeia', 'Achernar', 'Gacrux', 'Pulcherrima', 'Vindemiatrix', 'Sulafat']) {
  CANDIDATES[`gemini-${v.toLowerCase()}`] = { model: GEMINI, voice: v, format: 'wav' };
  CANDIDATES[`gemini-${v.toLowerCase()}-warm`] = {
    model: GEMINI,
    voice: v,
    format: 'wav',
    instructions: 'Speak like a warm, expressive, down-to-earth woman chatting with a friend: lively, conversational and confident.',
  };
}
const IDS = Object.keys(CANDIDATES);

// ---------- decoding ----------
function decodeWav(b: Uint8Array): { pcm: Float32Array; rate: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 44 || dv.getUint32(0, false) !== 0x52494646) return null; // RIFF
  let p = 12, fmt = 1, ch = 1, rate = 16000, bits = 16;
  while (p + 8 <= b.length) {
    const id = dv.getUint32(p, false), size = dv.getUint32(p + 4, true);
    if (id === 0x666d7420) { fmt = dv.getUint16(p + 8, true); ch = dv.getUint16(p + 10, true); rate = dv.getUint32(p + 12, true); bits = dv.getUint16(p + 22, true); }
    if (id === 0x64617461) {
      const avail = b.length - p - 8, len = size > 0 && size <= avail ? size : avail;
      const step = (bits / 8) * ch, n = Math.floor(len / step), pcm = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const o = p + 8 + i * step;
        pcm[i] = fmt === 3 ? dv.getFloat32(o, true) : bits === 16 ? dv.getInt16(o, true) / 32768 : bits === 32 ? dv.getInt32(o, true) / 2147483648 : (dv.getUint8(o) - 128) / 128;
      }
      return { pcm, rate };
    }
    p += 8 + size + (size % 2);
  }
  return null;
}
export async function decode(b: Uint8Array): Promise<{ pcm: Float32Array; rate: number }> {
  const wav = decodeWav(b);
  if (wav) return wav;
  const d = new MPEGDecoder();
  await d.ready;
  const r = d.decode(b);
  d.free();
  return { pcm: r.channelData[0], rate: r.sampleRate };
}

// ---------- measurements ----------
function resample(x: Float32Array, from: number, to: number): Float32Array {
  // low-pass below the new Nyquist, then linear interpolation
  const fc = (0.45 * Math.min(from, to)) / from, taps = 63, h = new Float32Array(taps);
  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const m = i - (taps - 1) / 2, sinc = m === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * m) / (Math.PI * m);
    h[i] = sinc * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (taps - 1)));
    sum += h[i];
  }
  const y = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let acc = 0;
    for (let k = 0; k < taps; k++) { const j = n + k - 31; if (j >= 0 && j < x.length) acc += x[j] * h[k]; }
    y[n] = acc / sum;
  }
  const out = new Float32Array(Math.floor((x.length * to) / from));
  for (let i = 0; i < out.length; i++) {
    const t = (i * from) / to, j = Math.floor(t), f = t - j;
    out[i] = (y[j] ?? 0) * (1 - f) + (y[j + 1] ?? 0) * f;
  }
  return out;
}
const sorted = (a: number[]) => [...a].sort((p, q) => p - q);
const median = (a: number[]) => { const s = sorted(a); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const pct = (a: number[], q: number) => { const s = sorted(a); return s.length ? s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))] : 0; };

function polyRoots(c: number[]): Array<[number, number]> {
  // Durand-Kerner on the monic polynomial z^n + c[1] z^(n-1) + ... + c[n]
  const n = c.length - 1;
  let re = Array.from({ length: n }, (_, k) => Math.pow(0.9, k) * Math.cos(0.4 + k));
  let im = Array.from({ length: n }, (_, k) => Math.pow(0.9, k) * Math.sin(0.4 + k));
  for (let it = 0; it < 300; it++) {
    const nr = [...re], ni = [...im];
    for (let i = 0; i < n; i++) {
      let pr = 1, pi = 0;
      for (let k = 1; k <= n; k++) { const tr = pr * re[i] - pi * im[i] + c[k], ti = pr * im[i] + pi * re[i]; pr = tr; pi = ti; }
      let dr = 1, di = 0;
      for (let j = 0; j < n; j++) if (j !== i) { const ar = re[i] - re[j], ai = im[i] - im[j]; const tr = dr * ar - di * ai, ti = dr * ai + di * ar; dr = tr; di = ti; }
      const den = dr * dr + di * di || 1e-30;
      nr[i] = re[i] - (pr * dr + pi * di) / den;
      ni[i] = im[i] - (pi * dr - pr * di) / den;
    }
    re = nr; im = ni;
  }
  return re.map((r, i) => [r, im[i]]);
}

export function voiceFeatures(pcm: Float32Array, rate: number) {
  const x = rate === 16000 ? pcm : resample(pcm, rate, 16000);
  // pitch with YIN: 40 ms frames every 10 ms, 70-500 Hz
  const W = 640, hop = 160, tMin = 32, tMax = 229;
  const rms: number[] = [], f0s: number[] = [], aps: number[] = [];
  const d = new Float64Array(tMax + 2), dn = new Float64Array(tMax + 2);
  for (let s = 0; s + W + tMax + 1 < x.length; s += hop) {
    let e = 0;
    for (let j = 0; j < W; j++) e += x[s + j] * x[s + j];
    rms.push(Math.sqrt(e / W));
    for (let t = 1; t <= tMax + 1; t++) { let acc = 0; for (let j = 0; j < W; j++) { const df = x[s + j] - x[s + j + t]; acc += df * df; } d[t] = acc; }
    let run = 0;
    dn[0] = 1;
    for (let t = 1; t <= tMax + 1; t++) { run += d[t]; dn[t] = run > 0 ? (d[t] * t) / run : 1; }
    let best = -1;
    for (let t = tMin; t <= tMax; t++) if (dn[t] < 0.15 && dn[t] <= dn[t + 1]) { best = t; break; }
    if (best < 0) { best = tMin; for (let t = tMin; t <= tMax; t++) if (dn[t] < dn[best]) best = t; }
    const a = dn[best - 1], b2 = dn[best], c2 = dn[best + 1], den = a - 2 * b2 + c2;
    const tau = best + (den !== 0 ? (0.5 * (a - c2)) / den : 0);
    f0s.push(16000 / tau);
    aps.push(b2);
  }
  const loud = pct(rms, 95);
  const voiced = f0s.map((_, i) => aps[i] < 0.2 && rms[i] > loud * 0.06);
  const vf = f0s.filter((_, i) => voiced[i]);
  // vocal-tract resonances: LPC order 12 at 10 kHz, 25 ms frames, voiced frames only
  const y = resample(x, 16000, 10000);
  for (let i = y.length - 1; i > 0; i--) y[i] -= 0.97 * y[i - 1];
  const FW = 250, F: number[][] = [[], [], []];
  for (let k = 0; k < voiced.length; k++) {
    if (!voiced[k]) continue;
    const s = Math.round(k * 100 + 200 - FW / 2);
    if (s < 0 || s + FW > y.length) continue;
    const fr = new Float64Array(FW);
    for (let j = 0; j < FW; j++) fr[j] = y[s + j] * (0.54 - 0.46 * Math.cos((2 * Math.PI * j) / (FW - 1)));
    const p = 12, r = new Float64Array(p + 1);
    for (let l = 0; l <= p; l++) { let acc = 0; for (let j = l; j < FW; j++) acc += fr[j] * fr[j - l]; r[l] = acc; }
    if (r[0] <= 0) continue;
    const a = new Float64Array(p + 1);
    a[0] = 1;
    let err = r[0] * (1 + 1e-9);
    for (let i = 1; i <= p; i++) {
      let acc = r[i];
      for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
      const kk = -acc / err, prev = a.slice();
      for (let j = 1; j < i; j++) a[j] = prev[j] + kk * prev[i - j];
      a[i] = kk;
      err *= 1 - kk * kk;
    }
    const roots = polyRoots(Array.from(a)).filter(([, im]) => im > 0)
      .map(([re, im]) => ({ f: (Math.atan2(im, re) * 10000) / (2 * Math.PI), bw: (-10000 / Math.PI) * Math.log(Math.hypot(re, im)) }))
      .filter((q) => q.f > 90 && q.f < 4900 && q.bw < 500)
      .sort((p1, p2) => p1.f - p2.f);
    if (roots.length >= 3) for (let i = 0; i < 3; i++) F[i].push(roots[i].f);
  }
  const st = (hz: number) => 12 * Math.log2(Math.max(hz, 1) / 100);
  return {
    seconds: +(x.length / 16000).toFixed(2),
    voiced: +(vf.length / Math.max(1, f0s.length)).toFixed(2),
    f0: Math.round(median(vf)),
    f0p10: Math.round(pct(vf, 10)),
    f0p90: Math.round(pct(vf, 90)),
    rangeSt: +(st(pct(vf, 90)) - st(pct(vf, 10))).toFixed(1),
    f1: Math.round(median(F[0])),
    f2: Math.round(median(F[1])),
    f3: Math.round(median(F[2])),
  };
}

// ---------- endpoint ----------
let busy = false, day = '', count = 0;
async function speak(c: Candidate) {
  const result = await generateSpeech({
    model: gateway.speech(c.model),
    text: TEXT,
    voice: c.voice,
    outputFormat: c.format,
    ...(c.instructions ? { instructions: c.instructions } : {}),
  });
  return result.audio;
}

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; count = 0; }
  const batch = q.get('batch');
  const id = q.get('c') ?? '';
  if (batch === null && !CANDIDATES[id]) return Response.json({ error: 'unknown candidate', candidates: IDS }, { status: 404 });
  if (busy || count >= 150) return Response.json({ error: 'busy' }, { status: 429 });
  busy = true;
  try {
    if (batch !== null) {
      const group = IDS.slice(Number(batch) * 6, Number(batch) * 6 + 6), out: Record<string, unknown> = {};
      await Promise.all(group.map(async (g) => {
        count++;
        try {
          const audio = await speak(CANDIDATES[g]);
          const { pcm, rate } = await decode(audio.uint8Array);
          out[g] = { type: audio.mediaType, rate, ...voiceFeatures(pcm, rate) };
        } catch (error) {
          out[g] = { error: String((error as Error)?.message ?? error).slice(0, 200) };
        }
      }));
      return Response.json({ batch: Number(batch), results: out });
    }
    count++;
    const audio = await speak(CANDIDATES[id]);
    return new Response(new Blob([audio.uint8Array as Uint8Array<ArrayBuffer>]), {
      headers: { 'content-type': audio.mediaType || 'application/octet-stream', 'x-candidate': id, 'cache-control': 'no-store' },
    });
  } catch (error) {
    const e = error as { name?: string; message?: string; statusCode?: number };
    return Response.json({ error: { name: e?.name, status: e?.statusCode, message: String(e?.message ?? error).slice(0, 400) } }, { status: 502 });
  } finally {
    busy = false;
  }
}
