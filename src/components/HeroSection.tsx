import FadeIn from './FadeIn';
import Magnet from './Magnet';
import LivingPortrait from './LivingPortrait';
import { ContactButton } from './Buttons';
import { openChat, scrollToId } from '../lib/chatBus';

const NAV: Array<[label: string, action: () => void]> = [
  ['About', () => scrollToId('about')],
  ['Styles', () => scrollToId('styles')],
  ['Resources', () => scrollToId('resources')],
  ['Ask', () => openChat()],
];

export default function HeroSection() {
  return (
    <section className="relative flex h-screen flex-col" style={{ overflowX: 'clip', minHeight: 560 }}>
      <FadeIn delay={0} y={-20}>
        <nav className="flex items-center justify-between px-6 pt-6 md:px-10 md:pt-8">
          {NAV.map(([label, action]) => (
            <button
              key={label}
              type="button"
              onClick={action}
              className="text-sm font-medium uppercase tracking-wider text-[#D7E2EA] transition-opacity duration-200 hover:opacity-70 md:text-lg lg:text-[1.4rem]"
            >
              {label}
            </button>
          ))}
        </nav>
      </FadeIn>

      <div className="overflow-hidden">
        <FadeIn delay={0.15} y={40}>
          <h1 className="hero-heading mt-6 w-full whitespace-nowrap text-center text-[12.4vw] font-black uppercase leading-none tracking-tight sm:mt-4 sm:text-[12.8vw] md:-mt-5 md:text-[13.2vw] lg:text-[13.9vw]">
            Hi, i&apos;m faithea
          </h1>
        </FadeIn>
      </div>

      <div className="flex-1" />

      <div className="pointer-events-none relative z-20 flex items-end justify-between px-6 pb-7 sm:pb-8 md:px-10 md:pb-10 [&>*]:pointer-events-auto">
        <FadeIn delay={0.35} y={20}>
          <p
            className="max-w-[160px] font-light uppercase leading-snug tracking-wide text-[#D7E2EA] sm:max-w-[220px] md:max-w-[260px]"
            style={{ fontSize: 'clamp(0.75rem, 1.4vw, 1.5rem)' }}
          >
            an ai cosmetologist for every hair, skin, nail and salon question
          </p>
        </FadeIn>
        <FadeIn delay={0.5} y={20}>
          <Magnet padding={50} strength={5}>
            <ContactButton label="Ask Faithea" />
          </Magnet>
        </FadeIn>
      </div>

      <LivingPortrait />
    </section>
  );
}
