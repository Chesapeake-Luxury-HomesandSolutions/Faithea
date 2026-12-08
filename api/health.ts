import { generateText } from 'ai';
import { gateway } from '@ai-sdk/gateway';

// Quick status check. /api/health tells you the app is up and which model it uses.
// /api/health?ping=1 makes one tiny AI call (a fraction of a cent) to prove the AI connection works.

const MODEL = process.env.FAITHEA_MODEL || 'anthropic/claude-sonnet-5';
let lastPing = 0;

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (url.searchParams.get('ping') !== '1') {
    return Response.json({ ok: true, app: 'faithea', model: MODEL });
  }
  if (Date.now() - lastPing < 10_000) {
    return Response.json({ ok: false, error: 'Wait a few seconds between pings.' }, { status: 429 });
  }
  lastPing = Date.now();
  try {
    const { text } = await generateText({
      model: gateway(MODEL),
      prompt: 'Reply with exactly one word: ready',
      maxOutputTokens: 8,
    });
    return Response.json({ ok: true, model: MODEL, reply: text.trim() });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, model: MODEL, error: message.slice(0, 400) }, { status: 500 });
  }
}
