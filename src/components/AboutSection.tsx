import { Scissors, Sparkles, Palette, Droplet, type LucideIcon } from 'lucide-react';
import FadeIn from './FadeIn';
import AnimatedText from './AnimatedText';
import { ContactButton } from './Buttons';

// Glossy "3D" orbs in the corners, drawn with CSS so the page needs no outside images.
function Orb({ Icon, from, to }: { Icon: LucideIcon; from: string; to: string }) {
  return (
    <div
      className="relative aspect-square w-full rounded-full"
      style={{
        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.85) 0%, ${from} 18%, ${to} 70%, #0c0c0c 100%)`,
        boxShadow: `0 30px 60px -20px ${to}aa, inset -14px -18px 40px rgba(0,0,0,.45), inset 10px 12px 24px rgba(255,255,255,.18)`,
      }}
      aria-hidden="true"
    >
      <Icon className="absolute left-1/2 top-1/2 h-[42%] w-[42%] -translate-x-1/2 -translate-y-1/2 text-white" strokeWidth={1.6} style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.35))' }} />
    </div>
  );
}

const ABOUT =
  "I'm Faithea, an AI cosmetologist built for everyone who loves beauty, from students and stylists to salon owners and clients. Hair, color, chemistry, skin, nails, lashes, sanitation and your state's licensing rules: ask me anything and I'll give you a clear, useful answer, plus fresh style ideas whenever you need inspiration. Let's make something beautiful together!";

export default function AboutSection() {
  return (
    <section id="about" className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-20 sm:px-8 md:px-10">
      <FadeIn delay={0.1} x={-80} y={0} duration={0.9} className="absolute left-[1%] top-[4%] w-[120px] sm:left-[2%] sm:w-[160px] md:left-[4%] md:w-[210px]">
        <Orb Icon={Scissors} from="#E9A6F2" to="#7621B0" />
      </FadeIn>
      <FadeIn delay={0.25} x={-80} y={0} duration={0.9} className="absolute bottom-[8%] left-[3%] w-[100px] sm:left-[6%] sm:w-[140px] md:left-[10%] md:w-[180px]">
        <Orb Icon={Palette} from="#FFC38A" to="#BE4C00" />
      </FadeIn>
      <FadeIn delay={0.15} x={80} y={0} duration={0.9} className="absolute right-[1%] top-[4%] w-[120px] sm:right-[2%] sm:w-[160px] md:right-[4%] md:w-[210px]">
        <Orb Icon={Sparkles} from="#FF9BE8" to="#B600A8" />
      </FadeIn>
      <FadeIn delay={0.3} x={80} y={0} duration={0.9} className="absolute bottom-[8%] right-[3%] w-[130px] sm:right-[6%] sm:w-[170px] md:right-[10%] md:w-[220px]">
        <Orb Icon={Droplet} from="#BFD9FF" to="#3B4C8C" />
      </FadeIn>

      <div className="relative z-10 flex flex-col items-center gap-16 sm:gap-20 md:gap-24">
        <div className="flex flex-col items-center gap-10 sm:gap-14 md:gap-16">
          <FadeIn delay={0} y={40}>
            <h2 className="hero-heading text-center font-black uppercase leading-none tracking-tight" style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
              About me
            </h2>
          </FadeIn>
          <AnimatedText
            text={ABOUT}
            className="max-w-[560px] text-center font-medium leading-relaxed text-[#D7E2EA]"
            style={{ fontSize: 'clamp(1rem, 2vw, 1.35rem)' }}
          />
        </div>
        <ContactButton label="Ask Faithea" />
      </div>
    </section>
  );
}
