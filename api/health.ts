import { experimental_generateSpeech as generateSpeech, experimental_transcribe as transcribe, generateText, isStepCount } from 'ai';
import { gateway } from '@ai-sdk/gateway';

// Status checks.
//   /api/health             the app is up, which model it uses, and how it signs in to AI Gateway
//   /api/health?ping=1      one tiny AI call (a fraction of a cent) to prove the AI connection works
//   /api/health?ping=chat   one question with the same model, settings and web search as the chat (1-3 cents)
//   /api/health?ping=voice  her voice says a sentence, and the transcriber writes it back down (a fraction of a cent)
// Each result is reused for 10 seconds, so checking again right away costs nothing.
// Errors are shown in full, so a failed check says what to fix.

const MODEL = process.env.FAITHEA_MODEL || 'anthropic/claude-sonnet-5';
const VOICE_MODEL = process.env.FAITHEA_VOICE_MODEL || 'microsoft/mai-voice-2.1-flash';
const VOICE = process.env.FAITHEA_VOICE || 'en-US-Harper';
const HEAR_MODEL = process.env.FAITHEA_TRANSCRIBE_MODEL || 'openai/gpt-4o-mini-transcribe';
const recent: Record<string, { at: number; status: number; body: Record<string, unknown> }> = {};

function authMethod(req: Request): string {
  if (process.env.AI_GATEWAY_API_KEY) return 'api-key';
  if (req.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN) return 'vercel-oidc';
  return 'none';
}

function describe(error: unknown): Record<string, unknown> {
  const e = (error ?? {}) as { name?: string; message?: string; statusCode?: number; type?: string; cause?: unknown };
  const cause = e.cause as { name?: string; message?: string } | undefined;
  return {
    name: e.name,
    status: e.statusCode,
    type: e.type,
    message: String(e.message ?? error).slice(0, 500),
    cause: cause?.message ? `${cause.name ?? 'Error'}: ${String(cause.message).slice(0, 300)}` : undefined,
  };
}

async function check(kind: 'ping' | 'chat' | 'voice'): Promise<{ status: number; body: Record<string, unknown> }> {
  try {
    if (kind === 'voice') {
      const spoken = await generateSpeech({ model: gateway.speech(VOICE_MODEL), text: "Hi, I'm Faithea. Ask me anything about hair.", voice: VOICE, outputFormat: 'mp3' });
      const heard = await transcribe({ model: gateway.transcription(HEAR_MODEL), audio: spoken.audio.uint8Array });
      return { status: 200, body: { ok: true, check: 'voice', voice: `${VOICE_MODEL} ${VOICE}`, transcriber: HEAR_MODEL, bytes: spoken.audio.uint8Array.length, type: spoken.audio.mediaType, heard: heard.text.trim() } };
    }
    if (kind === 'ping') {
      const { text } = await generateText({ model: gateway(MODEL), prompt: 'Reply with exactly one word: ready', maxOutputTokens: 8 });
      return { status: 200, body: { ok: true, check: 'ping', model: MODEL, reply: text.trim() } };
    }
    const result = await generateText({
      model: gateway(MODEL),
      system: 'You are Faithea, an AI cosmetologist. Use web search for laws and anything current.',
      prompt: 'Search the web for the official Maryland State Board of Cosmetologists page, then reply in one short sentence with its link.',
      tools: {
        perplexity_search: gateway.tools.perplexitySearch({ maxResults: 3, maxTokensPerPage: 600, maxTokens: 3000, country: 'US' }),
      },
      stopWhen: isStepCount(4),
      maxOutputTokens: 300,
    });
    const searched = result.steps.some((s) => s.toolCalls.length > 0);
    return { status: 200, body: { ok: true, check: 'chat', model: MODEL, searched, reply: result.text.trim().slice(0, 300) } };
  } catch (error) {
    // 200 with ok:false, so any browser or link checker shows the error text
    return { status: 200, body: { ok: false, check: kind, model: MODEL, error: describe(error) } };
  }
}

export async function GET(req: Request): Promise<Response> {
  const ping = new URL(req.url).searchParams.get('ping');
  if (ping !== '1' && ping !== 'chat' && ping !== 'voice') {
    return Response.json({ ok: true, app: 'faithea', model: MODEL, auth: authMethod(req) });
  }
  const kind = ping === 'chat' ? 'chat' : ping === 'voice' ? 'voice' : 'ping';
  const last = recent[kind];
  if (last && Date.now() - last.at < 10_000) {
    return Response.json({ ...last.body, reused: true }, { status: last.status });
  }
  const { status, body } = await check(kind);
  recent[kind] = { at: Date.now(), status, body };
  return Response.json({ ...body, auth: authMethod(req) }, { status });
}

// Some link checkers send HEAD first: answer it without making an AI call.
export function HEAD(): Response {
  return new Response(null, { status: 200 });
}
