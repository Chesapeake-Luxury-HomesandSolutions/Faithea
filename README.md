# Faithea — AI Cosmetologist

A full-stack web app: a landing page with Faithea's living portrait and a chat where anyone can ask cosmetology questions (hair, color, skin, nails, makeup, sanitation, state laws and licensing, salon business) and get clear answers, style ideas and official sources.

## What's inside

| Part | Where | What it does |
| --- | --- | --- |
| Page | `src/` | React 18 + TypeScript + Tailwind 3 + Framer Motion + Lucide. Hero with the living portrait, style-idea marquee, about, expertise, resources (state boards, safety, price calculator, study tools) and the chat panel. |
| Living portrait | `src/portrait/engine.js`, `public/faithea/` | WebGL "soft sheet" engine. Shows one picture of Faithea at a time; eyes follow the cursor, she blinks, her skin stretches when pulled, and tapping her hair or a swatch changes its colour while her eyes keep following. |
| Chat API | `api/chat.ts` | Vercel Function. Streams Claude's answers through Vercel AI Gateway, with Perplexity web search for laws and anything current. Accepts photos (resized in the browser). |
| Voice | `api/speak.ts`, `api/transcribe.ts`, `src/lib/voice.ts` | Visitors tap the mic to ask out loud; Faithea answers out loud, sentence by sentence as her answer arrives. Every answer also has a Listen button. |
| Health check | `api/health.ts` | `/api/health` shows status; `/api/health?ping=1` makes one tiny AI call to prove the connection. |

## Run it on Vercel (recommended)

1. Push this folder to a GitHub repository.
2. In Vercel, import the repository (framework: Vite). No environment variables are needed: Vercel gives the project an OIDC token that AI Gateway accepts.
3. Open `/api/health?ping=1` on the deployment. It should answer `{"ok":true,...,"reply":"ready"}`.

AI answers are billed to the team's AI Gateway credits (a typical answer costs about one to two cents with the default model; a web search adds half a cent). The chat endpoint limits each visitor to 8 messages a minute and 150 a day. To cap spending, set a budget in Vercel: AI Gateway → Budgets.

Optional environment variables are listed in `.env.example`.

## Run it locally

```bash
npm install
npx vercel link   # once, to connect to the Vercel project
npx vercel env pull   # gets a development OIDC token
npx vercel dev
```

## Faithea's pictures

The portrait reads `public/faithea/manifest.json`:

```json
{ "version": "g1", "names": ["rest", "closed", "half", "left", "right", "up", "upright"], "hairMask": true }
```

Each name needs two square WebP files with a transparent background, `public/faithea/1024/<name>.webp` and `public/faithea/640/<name>.webp`, all lined up exactly with `rest`. Bump `version` whenever pictures change.

- `rest` is required. Her eyes sit at 45.5% from the top, 40% and 60% from the left; her mouth at about 67%.
- Eye directions: `right`, `ene`, `upright`, `nne`, `up`, `nnw`, `wnw`, `left`, `wsw`, `downleft`, `ssw`, `down`, `sse`, `downright`, `ese`. Any that are missing fall back to the nearest one that exists; looking down falls back to `half` (lowered lids).
- `closed` and `half` let her blink and start with her eyes shut.
- Every other expression (`kiss`, `laugh`, `yawn`, ...) is optional. Missing ones simply keep her resting face.
- Only the eyes differ between the pictures: everything else is the same pixels as `rest`, so swapping pictures never flickers.

### Hair colour

`hairmask.webp` (in both sizes) marks where her hair is. The shader paints a new colour onto those pixels, so her eyes keep following the pointer in every colour. Visitors change it by tapping her hair or the swatches under her portrait. The colours are `HAIR_COLORS` at the top of `src/portrait/engine.js`: `lo` is the colour of the darkest strands, `hi` the brightest, `lift` lightens the middle tones. Add, remove or reorder entries there and the swatches follow.

## Voice

- Speaking: `microsoft/mai-voice-2.1-flash`, voice `en-US-Harper`, about $15 per million characters (roughly 2 cents for a typical answer). Change it with the `FAITHEA_VOICE_MODEL`, `FAITHEA_VOICE` and (for voices that take one) `FAITHEA_VOICE_STYLE` environment variables.
- Listening: `openai/gpt-4o-mini-transcribe`, a small fraction of a cent per question. Change it with `FAITHEA_TRANSCRIBE_MODEL`.
- Voice is only used when a visitor taps the mic or Listen. Limits per visitor: 45 voice pieces a minute and 800 a day; 20 spoken questions a minute and 300 a day.
- `/api/health?ping=voice` makes her say a sentence and writes it back down, to prove both work.

## Notes

- Faithea is an AI assistant for education and inspiration, not a licensed professional. The page and the chat remind visitors to confirm laws with their state board and to see a dermatologist for skin, scalp or nail conditions.
- Chat history is kept only in the visitor's browser. Photos are not stored.
