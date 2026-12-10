import { experimental_generateSpeech as generateSpeech } from 'ai';
import { gateway } from '@ai-sdk/gateway';

// Faithea's voice: turns one short piece of an answer into speech (MP3).
// The page splits each answer into a few sentences at a time, so she starts talking quickly.
// About $15 per million characters with the default voice: roughly 2 cents for a typical answer.

const MODEL = process.env.FAITHEA_VOICE_MODEL || 'microsoft/mai-voice-2.1-flash';
const VOICE = process.env.FAITHEA_VOICE || 'en-US-Harper';
const STYLE = process.env.FAITHEA_VOICE_STYLE || '';
const MAX_CHARS = 900;

// Per-visitor limits, kept in memory: generous for real listening, tight enough to stop abuse.
const PER_MINUTE = 45;
const PER_DAY = 800;
const hits = new Map<string, { minute: number[]; day: number; dayStart: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip) ?? { minute: [], day: 0, dayStart: now };
  if (now - h.dayStart > 86_400_000) { h.day = 0; h.dayStart = now; }
  h.minute = h.minute.filter((t) => now - t < 60_000);
  if (h.minute.length >= PER_MINUTE || h.day >= PER_DAY) { hits.set(ip, h); return true; }
  h.minute.push(now);
  h.day++;
  hits.set(ip, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.dayStart > 86_400_000) hits.delete(k);
  return false;
}

export async function POST(req: Request): Promise<Response> {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return Response.json({ error: 'Too many voice requests. Please wait a minute.' }, { status: 429 });
  let text = '';
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
  } catch {
    return Response.json({ error: 'Bad request.' }, { status: 400 });
  }
  if (!text) return Response.json({ error: 'Nothing to say.' }, { status: 400 });
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
  try {
    const result = await generateSpeech({
      model: gateway.speech(MODEL),
      text,
      voice: VOICE,
      outputFormat: 'mp3',
      ...(STYLE ? { instructions: STYLE } : {}),
    });
    return new Response(new Blob([result.audio.uint8Array as Uint8Array<ArrayBuffer>]), {
      headers: { 'content-type': result.audio.mediaType || 'audio/mpeg', 'cache-control': 'no-store' },
    });
  } catch (error) {
    console.error('speak error', error);
    return Response.json({ error: 'Faithea could not speak just now.' }, { status: 502 });
  }
}

export function GET(): Response {
  return Response.json({ error: 'Use POST.' }, { status: 405 });
}
