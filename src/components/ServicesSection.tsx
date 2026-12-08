import { ArrowUpRight } from 'lucide-react';
import FadeIn from './FadeIn';
import { openChat } from '../lib/chatBus';

const ITEMS: Array<[name: string, text: string, ask: string]> = [
  ['Cutting & Styling', 'Cuts for every face shape and texture, blowouts, silk presses, updos, and the tools and techniques behind them.', 'What haircut would suit me? Ask me what you need to know first.'],
  ['Color & Chemistry', 'Levels and tones, formulas and developer, lightening, color correction, perms, relaxers and smoothing treatments.', 'Explain how to choose the right developer volume and when to use each one.'],
  ['Textured Hair', 'Natural hair care, braids, locs, twists, protective styles, wigs and extensions, and keeping curls and coils healthy.', 'Build me a simple wash-day routine for natural 4C hair.'],
  ['Skin & Esthetics', 'Skin types, facials, exfoliation, waxing, brows and lashes, and which ingredients are worth knowing.', 'How do I figure out my skin type, and what basic routine fits each one?'],
  ['Nails', 'Manicures, pedicures, gel, acrylic, dip and nail art, plus nail health and safe removal.', 'What is the difference between gel, acrylic, dip and hard gel, and which lasts longest?'],
  ['Makeup', 'Everyday, bridal and editorial looks, undertones and shade matching, and kit hygiene.', 'How do I find my undertone and match my foundation shade?'],
  ['Laws & Licensing', 'State board rules, license requirements, exams, renewals and continuing education, with official sources.', 'What do I need to get a cosmetology license in my state?'],
  ['Salon Business', 'Pricing, service menus, client policies, booth rent or commission, marketing and growing your book.', 'Booth rent vs commission vs suite: help me compare them for my situation.'],
];

export default function ServicesSection() {
  return (
    <section id="expertise" className="relative z-0 rounded-t-[40px] bg-white px-5 py-20 sm:rounded-t-[50px] sm:px-8 sm:py-24 md:rounded-t-[60px] md:px-10 md:py-32">
      <FadeIn y={40}>
        <h2 className="mb-16 text-center font-black uppercase leading-none tracking-tight text-[#0C0C0C] sm:mb-20 md:mb-28" style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          What I know
        </h2>
      </FadeIn>
      <div className="mx-auto max-w-5xl">
        {ITEMS.map(([name, text, ask], i) => (
          <FadeIn key={name} delay={i * 0.1}>
            <div className="flex items-start gap-6 py-8 sm:gap-10 sm:py-10 md:py-12" style={{ borderTop: i === 0 ? undefined : '1px solid rgba(12, 12, 12, 0.15)' }}>
              <div className="font-black leading-none text-[#0C0C0C]" style={{ fontSize: 'clamp(3rem, 10vw, 140px)' }}>
                {String(i + 1).padStart(2, '0')}
              </div>
              <div className="flex flex-col gap-2 pt-1 sm:gap-3 md:pt-4">
                <h3 className="font-medium uppercase text-[#0C0C0C]" style={{ fontSize: 'clamp(1rem, 2.2vw, 2.1rem)' }}>
                  {name}
                </h3>
                <p className="max-w-2xl font-light leading-relaxed text-[#0C0C0C] opacity-60" style={{ fontSize: 'clamp(0.85rem, 1.6vw, 1.25rem)' }}>
                  {text}
                </p>
                <button
                  type="button"
                  onClick={() => openChat(ask)}
                  className="mt-1 inline-flex w-fit items-center gap-1 text-xs font-medium uppercase tracking-widest text-[#7621B0] transition-opacity hover:opacity-70 sm:text-sm"
                >
                  Ask about this <ArrowUpRight size={16} />
                </button>
              </div>
            </div>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}
