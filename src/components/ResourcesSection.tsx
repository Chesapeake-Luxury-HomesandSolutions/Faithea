import { useRef, useState, useEffect, type ReactNode } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { ArrowUpRight, Check, MapPin, ExternalLink } from 'lucide-react';
import FadeIn from './FadeIn';
import { LiveProjectButton } from './Buttons';
import { openChat } from '../lib/chatBus';
import { STATES, stateName, savedState, saveState } from '../lib/states';

function StackCard({ i, n, progress, category, title, action, children }: {
  i: number; n: number; progress: MotionValue<number>; category: string; title: string; action: ReactNode; children: ReactNode;
}) {
  const targetScale = 1 - (n - 1 - i) * 0.03;
  const scale = useTransform(progress, [i / n, 1], [1, targetScale]);
  return (
    <div className="sticky top-24 h-[85vh] md:top-32">
      <motion.div
        style={{ scale, top: `${i * 28}px`, transformOrigin: 'top center', height: 'min(72vh, 720px)' }}
        className="relative mx-auto flex w-full max-w-6xl flex-col gap-4 overflow-y-auto overscroll-contain rounded-[40px] border-2 border-[#D7E2EA] bg-[#0C0C0C] p-4 no-scrollbar sm:gap-6 sm:rounded-[50px] sm:p-6 md:rounded-[60px] md:p-8"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-2 pt-1 sm:px-3">
          <div className="hero-heading font-black leading-none" style={{ fontSize: 'clamp(3rem, 10vw, 140px)' }}>
            {String(i + 1).padStart(2, '0')}
          </div>
          <div className="flex min-w-[180px] flex-1 flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-[0.25em] text-[#D7E2EA]/60 sm:text-sm">{category}</span>
            <h3 className="font-medium uppercase leading-tight text-[#D7E2EA]" style={{ fontSize: 'clamp(1.25rem, 2.6vw, 2.4rem)' }}>
              {title}
            </h3>
          </div>
          <div className="hidden sm:block">{action}</div>
        </div>
        <div className="rounded-[28px] bg-[#141416] p-4 sm:rounded-[36px] sm:p-6 md:rounded-[44px] md:p-8">{children}</div>
        <div className="sm:hidden">{action}</div>
      </motion.div>
    </div>
  );
}

const chip =
  'inline-flex items-center gap-1.5 rounded-full border border-[#D7E2EA]/30 px-4 py-2 text-sm text-[#D7E2EA] transition-colors hover:border-[#D7E2EA]/70 hover:bg-[#D7E2EA]/10 text-left';

function useStateCode(): [string, (c: string) => void] {
  const [code, setCode] = useState(savedState());
  useEffect(() => {
    const on = (e: Event) => setCode((e as CustomEvent<string>).detail || '');
    window.addEventListener('faithea:state', on);
    return () => window.removeEventListener('faithea:state', on);
  }, []);
  return [code, (c) => { setCode(c); saveState(c); }];
}

function LawsBody() {
  const [code, setCode] = useStateCode();
  const where = code ? stateName(code) : 'my state';
  const asks: Array<[string, string]> = [
    ['License requirements', `What do I need to get a cosmetology license in ${where}? Training hours, exams, fees and how long it takes. Link the official board.`],
    ['Transfer my license', `How do I transfer an out-of-state cosmetology license to ${where} (reciprocity or endorsement)? Link the official board.`],
    ['Renewal & CE', `How often do cosmetology licenses renew in ${where}, and what continuing education is required? Link the official board.`],
    ['Braiding & threading', `What are the rules for hair braiding and eyebrow threading in ${where}? Is a license required?`],
    ['Salon & booth rules', `What licenses and sanitation rules apply to opening a salon or renting a booth or suite in ${where}?`],
    ['Esthetics & nails', `What licenses do estheticians and nail technicians need in ${where}, and what can each one legally do?`],
  ];
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.3fr] md:gap-10">
      <div className="flex flex-col gap-4">
        <p className="font-light leading-relaxed text-[#D7E2EA]/80">
          Every state writes its own rules for licenses, hours, exams and sanitation, and they change. Pick your state and Faithea checks official sources and links them in her answer.
        </p>
        <label className="flex items-center gap-3 rounded-full border border-[#D7E2EA]/30 px-4 py-3">
          <MapPin size={18} className="flex-none text-[#D7E2EA]/70" />
          <select
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full bg-transparent text-[#D7E2EA] outline-none [&>option]:bg-[#141416]"
            aria-label="Your state"
          >
            <option value="">Choose your state</option>
            {STATES.map(([c, name]) => (
              <option key={c} value={c}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <a href="https://nictesting.org/maps/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#f0b3ec] underline underline-offset-4">
          Find your state board (NIC directory) <ExternalLink size={14} />
        </a>
      </div>
      <div className="flex flex-wrap content-start gap-2.5">
        {asks.map(([label, q]) => (
          <button key={label} type="button" className={chip} onClick={() => openChat(q)}>
            {label} <ArrowUpRight size={14} />
          </button>
        ))}
      </div>
    </div>
  );
}

const SAFETY: Array<[string, string]> = [
  ['Clean, then disinfect', 'Wash off debris first, then use an EPA-registered disinfectant and keep surfaces wet for the full contact time on the label.'],
  ['One client, one use', 'Throw away porous single-use items like files, buffers and pumice after each client, unless your state allows otherwise.'],
  ['Test before you treat', 'Do a patch test before oxidation color, lightener, tints or lash adhesive, and a strand test before chemical services.'],
  ['Know your chemicals', 'Keep a Safety Data Sheet for every product, wear gloves, and ventilate, especially for nails and smoothing treatments.'],
  ['Watch for formaldehyde', 'Some smoothing treatments release formaldehyde when heated. Follow OSHA guidance or choose formaldehyde-free options.'],
  ['Blood exposure plan', 'Stop, glove up, clean and disinfect the tool and area, bandage, and bag contaminated waste per your state rules.'],
];

function SafetyBody() {
  return (
    <div className="flex flex-col gap-6">
      <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
        {SAFETY.map(([t, d]) => (
          <li key={t} className="flex gap-3">
            <span className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full" style={{ background: 'linear-gradient(123deg, #B600A8, #7621B0)' }}>
              <Check size={14} className="text-white" />
            </span>
            <span>
              <span className="block font-medium text-white">{t}</span>
              <span className="block text-sm font-light leading-relaxed text-[#D7E2EA]/75">{d}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <a className={chip} href="https://www.epa.gov/pesticide-registration/selected-epa-registered-disinfectants" target="_blank" rel="noopener noreferrer">EPA disinfectants <ExternalLink size={14} /></a>
        <a className={chip} href="https://www.osha.gov/hair-salons" target="_blank" rel="noopener noreferrer">OSHA: salons &amp; formaldehyde <ExternalLink size={14} /></a>
        <a className={chip} href="https://www.fda.gov/cosmetics/cosmetics-laws-regulations/modernization-cosmetics-regulation-act-2022-mocra" target="_blank" rel="noopener noreferrer">FDA cosmetics law (MoCRA) <ExternalLink size={14} /></a>
        <button type="button" className={chip} onClick={() => openChat('Walk me through a complete salon disinfection routine for tools, stations and foot spas, step by step.')}>
          Ask: full disinfection routine <ArrowUpRight size={14} />
        </button>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, prefix, suffix, step = 1 }: { label: string; value: number; onChange: (v: number) => void; prefix?: string; suffix?: string; step?: number }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs uppercase tracking-[0.18em] text-[#D7E2EA]/60">{label}</span>
      <span className="flex items-center gap-1 rounded-2xl border border-[#D7E2EA]/25 px-3 py-2 focus-within:border-[#D7E2EA]/70 sm:px-4 sm:py-2.5">
        {prefix && <span className="text-[#D7E2EA]/60">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Math.max(0, parseFloat(e.target.value) || 0))}
          className="w-full bg-transparent text-lg text-white outline-none"
        />
        {suffix && <span className="text-sm text-[#D7E2EA]/60">{suffix}</span>}
      </span>
    </label>
  );
}

function PriceBody() {
  const [minutes, setMinutes] = useState(90);
  const [product, setProduct] = useState(12);
  const [rate, setRate] = useState(35);
  const [overhead, setOverhead] = useState(15);
  const [margin, setMargin] = useState(20);
  const hours = minutes / 60;
  const labor = hours * rate, over = hours * overhead;
  const base = labor + over + product;
  const price = base * (1 + margin / 100);
  const rounded = Math.ceil(price / 5) * 5;
  const money = (v: number) => '$' + v.toFixed(2);
  return (
    <div className="grid gap-6 md:grid-cols-[1.2fr_1fr] md:gap-10">
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Field label="Service time" value={minutes} onChange={setMinutes} suffix="min" step={5} />
        <Field label="Product cost" value={product} onChange={setProduct} prefix="$" />
        <Field label="Your pay goal" value={rate} onChange={setRate} prefix="$" suffix="/hr" />
        <Field label="Overhead" value={overhead} onChange={setOverhead} prefix="$" suffix="/hr" />
        <Field label="Profit" value={margin} onChange={setMargin} suffix="%" />
      </div>
      <div className="flex flex-col justify-between gap-3 rounded-[24px] border border-[#D7E2EA]/15 p-4 sm:gap-4 sm:p-5">
        <div className="space-y-1.5 text-sm text-[#D7E2EA]/80">
          <div className="flex justify-between"><span>Your time</span><span>{money(labor)}</span></div>
          <div className="flex justify-between"><span>Overhead (rent, utilities, tools)</span><span>{money(over)}</span></div>
          <div className="flex justify-between"><span>Product</span><span>{money(product)}</span></div>
          <div className="flex justify-between"><span>Profit ({margin}%)</span><span>{money(price - base)}</span></div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#D7E2EA]/60">Suggested price</div>
          <div className="hero-heading text-5xl font-black leading-none sm:text-6xl">${rounded}</div>
          <div className="mt-1 text-xs text-[#D7E2EA]/50">Exact: {money(price)}, rounded up to the next $5</div>
        </div>
        <button
          type="button"
          className={chip}
          onClick={() => openChat(`Review my price: a ${minutes}-minute service with $${product} in product, my pay goal is $${rate}/hr, overhead about $${overhead}/hr, ${margin}% profit, so about $${rounded}. Is that competitive, and how should I adjust it for my market and experience?`)}
        >
          Ask Faithea to review this price <ArrowUpRight size={14} />
        </button>
      </div>
    </div>
  );
}

const STUDY: Array<[string, string, boolean]> = [
  ['Quiz me: infection control', 'Quiz me with 5 state board style multiple-choice questions on infection control. Ask one at a time and tell me if I am right before the next.', true],
  ['Quiz me: color theory', 'Quiz me with 5 state board style questions on hair color theory, one at a time, and explain each answer.', true],
  ['Practical exam tips', 'Give me a checklist to pass the cosmetology practical exam: setup, sanitation steps and the mistakes that fail people.', true],
  ['Write my service menu', 'Help me write a service menu with names, short descriptions and prices. Ask me what services I offer first.', true],
  ['Caption my latest look', 'Write 3 Instagram captions with hashtags for my latest client look. Ask me what the look is first.', true],
  ['Client consultation checklist', 'Give me a client consultation checklist for color and chemical services, including allergy and medical questions.', true],
  ['Booking & no-show policy', 'Write a friendly but firm booking, deposit, lateness and no-show policy for my salon.', true],
  ['Check product ingredients', 'Here is a product ingredient list. Tell me what each key ingredient does and flag anything to watch out for: ', false],
];

function StudyBody() {
  return (
    <div className="flex flex-col gap-5">
      <p className="font-light leading-relaxed text-[#D7E2EA]/80">
        For students prepping for state boards and pros growing their book. Tap one and Faithea starts right away.
      </p>
      <div className="flex flex-wrap gap-2.5">
        {STUDY.map(([label, q, send]) => (
          <button key={label} type="button" className={chip} onClick={() => openChat(q, send)}>
            {label} <ArrowUpRight size={14} />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ResourcesSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const cards: Array<{ category: string; title: string; action: ReactNode; body: ReactNode }> = [
    { category: 'State boards', title: 'Laws & licensing', action: <LiveProjectButton onClick={() => openChat('What cosmetology laws and license rules should I know in my state? Ask me my state first if you need it.')}>Ask Faithea</LiveProjectButton>, body: <LawsBody /> },
    { category: 'Infection control', title: 'Safety & sanitation', action: <LiveProjectButton href="https://www.osha.gov/hair-salons">OSHA guide</LiveProjectButton>, body: <SafetyBody /> },
    { category: 'Salon business', title: 'Price calculator', action: <LiveProjectButton onClick={() => openChat('How should I price my services? Walk me through cost, time, overhead and profit.')}>Pricing help</LiveProjectButton>, body: <PriceBody /> },
    { category: 'Students & pros', title: 'Study & grow', action: <LiveProjectButton onClick={() => openChat('Make me a 2-week study plan for my cosmetology state board written exam.')}>Study plan</LiveProjectButton>, body: <StudyBody /> },
  ];
  return (
    <section id="resources" className="relative z-10 -mt-10 rounded-t-[40px] bg-[#0C0C0C] px-4 pb-24 pt-20 sm:-mt-12 sm:rounded-t-[50px] sm:px-8 sm:pt-24 md:-mt-14 md:rounded-t-[60px] md:px-10 md:pt-32">
      <FadeIn y={40}>
        <h2 className="hero-heading mb-12 text-center font-black uppercase leading-none tracking-tight sm:mb-16 md:mb-20" style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          Resources
        </h2>
      </FadeIn>
      <div ref={ref}>
        {cards.map((c, i) => (
          <StackCard key={c.title} i={i} n={cards.length} progress={scrollYProgress} category={c.category} title={c.title} action={c.action}>
            {c.body}
          </StackCard>
        ))}
      </div>
    </section>
  );
}
