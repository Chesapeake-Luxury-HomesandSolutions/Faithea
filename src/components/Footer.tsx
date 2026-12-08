import FadeIn from './FadeIn';
import { ContactButton } from './Buttons';

export default function Footer() {
  return (
    <footer className="relative z-10 bg-[#0C0C0C] px-6 pb-28 pt-10 md:px-10">
      <FadeIn className="mx-auto flex max-w-6xl flex-col items-center gap-8 border-t border-[#D7E2EA]/10 pt-16 text-center">
        <div className="hero-heading font-black uppercase leading-none tracking-tight" style={{ fontSize: 'clamp(2.5rem, 9vw, 120px)' }}>
          Ask me anything
        </div>
        <ContactButton label="Start a chat" />
        <p className="max-w-2xl text-sm font-light leading-relaxed text-[#D7E2EA]/55">
          Faithea is an AI assistant for education and inspiration, not a licensed professional. Laws and rules differ by state and change over time, so confirm them with your state board. For skin, scalp or nail conditions, see a dermatologist or doctor.
        </p>
        <p className="text-xs uppercase tracking-[0.25em] text-[#D7E2EA]/40">
          Built by{' '}
          <a href="https://chesapeakeluxurysolutions.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-[#D7E2EA]/70">
            Chesapeake Luxury Solutions
          </a>
        </p>
      </FadeIn>
    </footer>
  );
}
