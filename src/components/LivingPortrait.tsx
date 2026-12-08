import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { HAIR_COLORS, startLivingPortrait } from '../portrait/engine';

type Manifest = { version: string; names: string[]; hairMask?: boolean };
type HairState = { index: number; ready: boolean };

const rgb = (c: number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const between = (lo: number[], hi: number[], t: number) => lo.map((v, i) => Math.round(v + (hi[i] - v) * t));

// Her own hair first, then every colour the portrait can paint (index -1, 0, 1, ...).
const SWATCHES = [
  { label: 'Her natural colour', css: 'linear-gradient(135deg, #8c4536 0%, #4b231e 50%, #1e1210 100%)' },
  ...HAIR_COLORS.map((h) => ({
    label: h.label,
    css: `linear-gradient(135deg, ${rgb(between(h.lo, h.hi, 0.85))} 0%, ${rgb(between(h.lo, h.hi, 0.45))} 50%, ${rgb(h.lo)} 100%)`,
  })),
];

// The living portrait, exactly as the design asks: one picture of Faithea on screen at a time,
// on a soft WebGL sheet. Pictures live in /public/faithea and are listed in manifest.json.
// Her eyes follow the pointer; tapping her hair, or a swatch below her, changes its colour.
export default function LivingPortrait() {
  const [version, setVersion] = useState('1');
  const [hair, setHair] = useState<HairState>({ index: -1, ready: false });

  useEffect(() => {
    const onHair = (e: Event) => setHair((e as CustomEvent<HairState>).detail);
    window.addEventListener('faithea:hair', onHair);
    const known = (window as unknown as { __faceHair?: HairState }).__faceHair;
    if (known) setHair(known);
    return () => window.removeEventListener('faithea:hair', onHair);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/faithea/manifest.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : { version: '1', names: ['rest'] }))
      .catch(() => ({ version: '1', names: ['rest'] }))
      .then((m: Manifest) => {
        if (cancelled) return;
        setVersion(m.version);
        // let React paint the markup, then wake the engine
        requestAnimationFrame(() =>
          startLivingPortrait({ base: '/faithea/', names: m.names, version: m.version, hairMask: Boolean(m.hairMask) }),
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pick = (index: number) => window.dispatchEvent(new CustomEvent('faithea:sethair', { detail: index }));

  return (
    <div className="hero-portrait-wrap" id="magnetWrap">
      <motion.div
        className="hero-portrait-inner"
        id="magnetInner"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.6, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <img id="faceFallback" src={`/faithea/1024/rest.webp?v=${version}`} alt="Faithea, the AI cosmetologist" draggable={false} />
        <canvas id="faceGl" aria-hidden="true"></canvas>
        <div id="faceProps" aria-hidden="true">
          <svg id="faceFly" viewBox="0 0 32 32">
            <path className="wing" d="M15 15C12 9.500 4.500 8.500 2 13c2.500 4.500 10 4.500 13 2z" />
            <path className="wing r" d="M17 15c3-5.500 10.500-6.500 13-2-2.500 4.500-10 4.500-13 2z" />
            <ellipse cx="16" cy="19.500" rx="4" ry="6.500" />
            <circle cx="16" cy="11.500" r="3.300" />
          </svg>
          <svg id="faceHand" viewBox="0 0 32 32">
            <path className="open" d="M10.500 16.500V8.200a1.800 1.800 0 0 1 3.600 0V14v-8a1.800 1.800 0 0 1 3.600 0V14 7a1.800 1.800 0 0 1 3.600 0v8-5a1.800 1.800 0 0 1 3.600 0v10.500c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-3.500-5.600c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.600 1z" />
            <path className="grab" d="M10.500 17v-3.300a1.800 1.800 0 0 1 3.600 0V14v-1.800a1.800 1.800 0 0 1 3.600 0V14v-1.300a1.800 1.800 0 0 1 3.600 0V14v-.3a1.800 1.800 0 0 1 3.600 0v6.800c0 5-3.400 8.500-8.400 8.500-3.600 0-5.700-1.600-7.600-4.600l-2.300-3.700c-.6-1 .1-2.200 1.200-2.400 1-.2 1.900.2 2.700 1z" />
          </svg>
        </div>
        {hair.ready && (
          <div className="hair-swatches" role="group" aria-label="Change Faithea's hair colour">
            {SWATCHES.map((s, i) => (
              <button
                key={s.label}
                type="button"
                className="hair-swatch"
                aria-label={s.label}
                aria-pressed={hair.index === i - 1}
                title={s.label}
                style={{ background: s.css }}
                onClick={() => pick(i - 1)}
              />
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
