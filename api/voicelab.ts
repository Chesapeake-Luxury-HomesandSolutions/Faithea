import { experimental_generateSpeech as generateSpeech } from 'ai';
import { gateway } from '@ai-sdk/gateway';

// TEMPORARY: reads one fixed sentence in each candidate voice, so the voices can be compared with
// Faithea's real voice. Only these candidates and this sentence, one request at a time, at most 150 a day.
// Remove once her voice is chosen.

const TEXT =
  "Hey love, I'm Faithea. Balayage is a hand-painted lightening technique, so your color grows out soft and natural. " +
  'If you want low maintenance, ask your stylist for a lived-in balayage and a gloss every six to eight weeks.';

const GEMINI = 'google/gemini-3.8-flash-lite-tts';
const CANDIDATES: Record<string, { model: string; voice: string; format: string; instructions?: string }> = {
  'openai-nova': { model: 'openai/tts-1-hd', voice: 'nova', format: 'mp3' },
  'openai-shimmer': { model: 'openai/tts-1-hd', voice: 'shimmer', format: 'mp3' },
  'openai-alloy': { model: 'openai/tts-1-hd', voice: 'alloy', format: 'mp3' },
  'mai-harper': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Harper', format: 'mp3' },
  'mai-iris': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Iris', format: 'mp3' },
  'mai-olivia': { model: 'microsoft/mai-voice-2.1-flash', voice: 'en-US-Olivia', format: 'mp3' },
  'grok-ara': { model: 'spacexai/grok-tts', voice: 'ara', format: 'mp3' },
  'grok-eve': { model: 'spacexai/grok-tts', voice: 'eve', format: 'mp3' },
  'grok-sal': { model: 'spacexai/grok-tts', voice: 'sal', format: 'mp3' },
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

let busy = false;
let day = '';
let count = 0;

export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get('c') ?? '';
  const c = CANDIDATES[id];
  if (!c) return Response.json({ error: 'unknown candidate', candidates: Object.keys(CANDIDATES) }, { status: 404 });
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; count = 0; }
  if (busy || count >= 150) return Response.json({ error: 'busy' }, { status: 429 });
  busy = true; count++;
  try {
    const result = await generateSpeech({
      model: gateway.speech(c.model),
      text: TEXT,
      voice: c.voice,
      outputFormat: c.format,
      ...(c.instructions ? { instructions: c.instructions } : {}),
    });
    const bytes = result.audio.uint8Array;
    return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), {
      headers: { 'content-type': result.audio.mediaType || 'application/octet-stream', 'x-candidate': id, 'cache-control': 'no-store' },
    });
  } catch (error) {
    const e = error as { name?: string; message?: string; statusCode?: number };
    return Response.json({ error: { name: e?.name, status: e?.statusCode, message: String(e?.message ?? error).slice(0, 400) } }, { status: 502 });
  } finally {
    busy = false;
  }
}
