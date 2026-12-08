import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { openChat } from '../lib/chatBus';

type Motif = 'waves' | 'braid' | 'curls' | 'gloss' | 'glow' | 'lash' | 'spark' | 'lines';
type Style = { title: string; cat: string; line: string; colors: [string, string, string]; motif: Motif };

const STYLES: Style[] = [
  { title: 'Knotless Braids', cat: 'Hair', line: 'Lightweight, low-tension braids that last for weeks.', colors: ['#2b1408', '#7a3e1d', '#c98a4b'], motif: 'braid' },
  { title: 'Silk Press', cat: 'Hair', line: 'Glossy, swingy straight hair with no chemicals.', colors: ['#120b0f', '#4a2a3a', '#b98aa0'], motif: 'waves' },
  { title: 'Curly Bob', cat: 'Hair', line: 'Shaped curls at chin length, full of bounce.', colors: ['#1a0f07', '#6b3a1c', '#e0a96d'], motif: 'curls' },
  { title: 'Balayage', cat: 'Color', line: 'Hand-painted, soft, lived-in lightness.', colors: ['#2a1a0c', '#8a5a2b', '#f3d29a'], motif: 'waves' },
  { title: 'Pixie Cut', cat: 'Hair', line: 'Short, cropped and confident.', colors: ['#0f1218', '#2e3a4a', '#9fb3c8'], motif: 'lines' },
  { title: 'Locs Updo', cat: 'Hair', line: 'Sculpted locs for weddings and big days.', colors: ['#1b0e06', '#5c3317', '#b07a43'], motif: 'braid' },
  { title: 'Butterfly Cut', cat: 'Hair', line: 'Face-framing layers with volume and movement.', colors: ['#21100f', '#7d3b34', '#f0a487'], motif: 'waves' },
  { title: 'Copper Red', cat: 'Color', line: 'Warm copper that glows in the sun.', colors: ['#2a0c02', '#a53b10', '#ff8a4c'], motif: 'waves' },
  { title: 'Finger Waves', cat: 'Hair', line: 'Sleek vintage S-waves with modern shine.', colors: ['#0d0d10', '#3a3550', '#c4b5f0'], motif: 'lines' },
  { title: 'Goddess Braids', cat: 'Hair', line: 'Braids with soft curly pieces left out.', colors: ['#1e0d12', '#6d2f45', '#e8a0b4'], motif: 'braid' },
  { title: 'Wolf Cut', cat: 'Hair', line: 'Shaggy, choppy layers with an edge.', colors: ['#101010', '#3d3d3d', '#bdbdbd'], motif: 'lines' },
  { title: 'Glass Skin', cat: 'Skin', line: 'Hydrated, luminous skin that looks lit from within.', colors: ['#2a1b1b', '#a3787a', '#ffe3dc'], motif: 'glow' },
  { title: 'Chrome French', cat: 'Nails', line: 'French tips with a mirror-chrome glaze.', colors: ['#141414', '#6e6e78', '#f2f2f7'], motif: 'gloss' },
  { title: 'Soft Glam', cat: 'Makeup', line: 'Blended neutrals, lifted lashes, a glossy lip.', colors: ['#2b1410', '#9c5a4e', '#f6c3b0'], motif: 'spark' },
  { title: 'Lash Lift', cat: 'Lashes', line: 'Your own lashes, curled and tinted for weeks.', colors: ['#0c0c12', '#33334d', '#a7a7d6'], motif: 'lash' },
  { title: 'Laminated Brows', cat: 'Brows', line: 'Brushed-up, fluffy brows that stay put.', colors: ['#1a120c', '#5a4330', '#d4b38c'], motif: 'lash' },
  { title: 'Bridal Updo', cat: 'Hair', line: 'Romantic, secure updos built to last all night.', colors: ['#1c1716', '#6f5d58', '#f1e6df'], motif: 'curls' },
  { title: 'Platinum Blonde', cat: 'Color', line: 'Icy, bright blonde with healthy shine.', colors: ['#1a1a1c', '#8c8f99', '#f4f6fb'], motif: 'waves' },
  { title: 'Twist-Out', cat: 'Hair', line: 'Defined, stretched natural curls.', colors: ['#1b0c06', '#5e321b', '#c98d5c'], motif: 'curls' },
  { title: 'Sleek Bun', cat: 'Hair', line: 'Polished, snatched and done in minutes.', colors: ['#0e0e0e', '#3a2f2a', '#a98b74'], motif: 'waves' },
  { title: 'Milky Nails', cat: 'Nails', line: 'Sheer milky white with a glassy finish.', colors: ['#1d1b1a', '#8d8580', '#fbf5ef'], motif: 'gloss' },
];

function MotifArt({ motif, color, seed }: { motif: Motif; color: string; seed: number }) {
  const r = (k: number) => {
    const x = Math.sin(seed * 91.7 + k * 13.13) * 43758.5453;
    return x - Math.floor(x);
  };
  const stroke = { fill: 'none', stroke: color, strokeLinecap: 'round' as const };
  switch (motif) {
    case 'waves':
      return (
        <g opacity={0.55}>
          {Array.from({ length: 9 }, (_, i) => {
            const y = 20 + i * 26, a = 18 + r(i) * 18;
            return <path key={i} {...stroke} strokeWidth={2 + r(i + 9) * 3} d={`M-20 ${y} C 80 ${y - a}, 140 ${y + a}, 230 ${y} S 380 ${y - a}, 450 ${y + 6}`} />;
          })}
        </g>
      );
    case 'lines':
      return (
        <g opacity={0.5}>
          {Array.from({ length: 14 }, (_, i) => {
            const x = 150 + i * 22;
            return <path key={i} {...stroke} strokeWidth={2.4} d={`M${x} -10 C ${x - 30} 80, ${x + 20 - r(i) * 30} 160, ${x - 50 + r(i + 3) * 30} 290`} />;
          })}
        </g>
      );
    case 'braid':
      return (
        <g opacity={0.6}>
          {[0, 1, 2].map((s) => {
            const x0 = 250 + s * 52;
            const d = Array.from({ length: 7 }, (_, k) => `${k === 0 ? 'M' : 'S'} ${x0 + (k % 2 ? 22 : -22)} ${k * 46 - 10}, ${x0} ${k * 46 + 13}`).join(' ');
            return <path key={s} {...stroke} strokeWidth={14} d={d} opacity={0.75} />;
          })}
        </g>
      );
    case 'curls':
      return (
        <g opacity={0.5}>
          {Array.from({ length: 16 }, (_, i) => {
            const cx = 180 + r(i) * 250, cy = 10 + r(i + 20) * 200, rr = 12 + r(i + 40) * 22;
            return <path key={i} {...stroke} strokeWidth={3} d={`M ${cx} ${cy} a ${rr} ${rr} 0 1 1 ${rr * 0.9} ${rr * 0.6} a ${rr * 0.6} ${rr * 0.6} 0 1 1 ${-rr * 0.5} ${-rr * 0.3}`} />;
          })}
        </g>
      );
    case 'gloss':
      return (
        <g>
          {Array.from({ length: 5 }, (_, i) => {
            const x = 210 + i * 46, h = 120 + (i % 2) * 18;
            return (
              <g key={i} transform={`translate(${x} ${40 + (i % 2) * 10})`}>
                <rect width={34} height={h} rx={17} fill={color} opacity={0.35} />
                <rect x={7} y={10} width={7} height={h * 0.55} rx={3.5} fill="#fff" opacity={0.55} />
              </g>
            );
          })}
        </g>
      );
    case 'glow':
      return (
        <g>
          <circle cx={320} cy={90} r={120} fill={color} opacity={0.28} />
          <circle cx={290} cy={70} r={55} fill="#fff" opacity={0.22} />
          <circle cx={350} cy={130} r={22} fill="#fff" opacity={0.2} />
        </g>
      );
    case 'lash':
      return (
        <g opacity={0.6}>
          {[0, 1].map((e) => (
            <g key={e} transform={`translate(${200 + e * 120} 110)`}>
              <path {...stroke} strokeWidth={4} d="M0 0 Q 45 -28 90 0" />
              {Array.from({ length: 9 }, (_, i) => {
                const t = i / 8, x = t * 90, y = -28 * 4 * t * (1 - t) * 0.5;
                return <path key={i} {...stroke} strokeWidth={2.4} d={`M ${x} ${y} q ${(t - 0.5) * 16} -14 ${(t - 0.5) * 26} -30`} />;
              })}
            </g>
          ))}
        </g>
      );
    case 'spark':
      return (
        <g fill={color} opacity={0.6}>
          {Array.from({ length: 9 }, (_, i) => {
            const x = 190 + r(i) * 220, y = 20 + r(i + 7) * 170, s = 6 + r(i + 14) * 14;
            return <path key={i} d={`M ${x} ${y - s} L ${x + s * 0.28} ${y - s * 0.28} L ${x + s} ${y} L ${x + s * 0.28} ${y + s * 0.28} L ${x} ${y + s} L ${x - s * 0.28} ${y + s * 0.28} L ${x - s} ${y} L ${x - s * 0.28} ${y - s * 0.28} Z`} />;
          })}
        </g>
      );
  }
}

function Tile({ s, seed }: { s: Style; seed: number }) {
  const [a, b, c] = s.colors;
  return (
    <button
      type="button"
      onClick={() => openChat(`Give me style ideas for a ${s.title.toLowerCase()}: who it suits, what to ask my stylist for, how long it lasts, upkeep and rough cost.`)}
      className="group relative h-[206px] w-[320px] flex-none overflow-hidden rounded-2xl text-left sm:h-[270px] sm:w-[420px]"
      style={{ background: `radial-gradient(120% 140% at 85% 10%, ${c} 0%, ${b} 38%, ${a} 78%)` }}
      aria-label={`Ask Faithea about ${s.title}`}
    >
      <svg className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" viewBox="0 0 420 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <MotifArt motif={s.motif} color={c} seed={seed} />
      </svg>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(12,12,12,0) 35%, rgba(12,12,12,.78) 100%)' }} />
      <span className="absolute left-5 top-5 rounded-full border border-white/40 bg-black/20 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-white backdrop-blur-sm">
        {s.cat}
      </span>
      <div className="absolute bottom-5 left-5 right-5">
        <div className="text-[22px] font-semibold uppercase leading-none tracking-tight text-white sm:text-[28px]">{s.title}</div>
        <div className="mt-2 text-sm font-light text-white/80">{s.line}</div>
        <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium uppercase tracking-widest text-white/90">
          Ask for ideas <ArrowUpRight size={14} />
        </div>
      </div>
    </button>
  );
}

export default function StyleMarquee() {
  const ref = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const sectionTop = el.getBoundingClientRect().top + window.scrollY;
      setOffset((window.scrollY - sectionTop + window.innerHeight) * 0.3);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const row1 = STYLES.slice(0, 11), row2 = STYLES.slice(11);
  const tripled1 = [...row1, ...row1, ...row1], tripled2 = [...row2, ...row2, ...row2];

  return (
    <section id="styles" ref={ref} className="bg-[#0C0C0C] pb-10 pt-24 sm:pt-32 md:pt-40" style={{ overflowX: 'clip' }} aria-label="Style inspiration">
      <h2 className="sr-only">Style inspiration</h2>
      <div className="flex flex-col gap-3">
        <div className="flex gap-3" style={{ transform: `translateX(${offset - 200}px)`, willChange: 'transform', marginLeft: '-1400px' }}>
          {tripled1.map((s, i) => (
            <Tile key={i} s={s} seed={i % 11} />
          ))}
        </div>
        <div className="flex gap-3" style={{ transform: `translateX(${-(offset - 200)}px)`, willChange: 'transform', marginLeft: '-1400px' }}>
          {tripled2.map((s, i) => (
            <Tile key={i} s={s} seed={11 + (i % 10)} />
          ))}
        </div>
      </div>
    </section>
  );
}
