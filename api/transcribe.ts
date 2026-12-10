import { experimental_transcribe as transcribe } from 'ai';
import { gateway } from '@ai-sdk/gateway';

// Turns a spoken question (a short recording from the visitor's microphone) into text.
// Costs a small fraction of a cent per question.

const MODEL = process.env.FAITHEA_TRANSCRIBE_MODEL || 'openai/gpt-4o-mini-transcribe';
const MAX_BYTES = 4 * 1024 * 1024; // about two minutes of compressed audio
const VOCAB =
  'A question for Faithea, an AI cosmetologist, about hair, color, skin, nails, makeup or salon licensing. ' +
  'Terms: balayage, ombre, highlights, lowlights, keratin, Olaplex, bond builder, toner, gloss, developer, ' +
  'relaxer, silk press, locs, braids, twist-out, wash-and-go, perm, microblading, lash lift, dermaplaning, ' +
  'acrylics, gel polish, dip powder, esthetician, barber, state board, Milady, NIC exam.';

const PER_MINUTE = 20;
const PER_DAY = 300;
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
  if (limited(ip)) return Response.json({ error: 'Too many voice questions. Please wait a minute.' }, { status: 429 });
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!type.startsWith('audio/') && type !== 'video/webm' && type !== 'video/mp4') {
    return Response.json({ error: 'Send the recording as audio.' }, { status: 415 });
  }
  const size = Number(req.headers.get('content-length') || 0);
  if (size > MAX_BYTES) return Response.json({ error: 'That recording is too long.' }, { status: 413 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_BYTES) return Response.json({ error: 'That recording is too long.' }, { status: 413 });
  if (bytes.length < 800) return Response.json({ text: '' });
  try {
    const result = await transcribe({
      model: gateway.transcription(MODEL),
      audio: bytes,
      providerOptions: { openai: { language: 'en', prompt: VOCAB } },
    });
    return Response.json({ text: result.text.trim() });
  } catch (error) {
    console.error('transcribe error', error);
    return Response.json({ error: 'I could not hear that clearly. Please try again.' }, { status: 502 });
  }
}

export function GET(): Response {
  return Response.json({ error: 'Use POST.' }, { status: 405 });
}
