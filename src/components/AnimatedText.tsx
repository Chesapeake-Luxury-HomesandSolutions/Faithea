import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useRef } from 'react';

function Char({ ch, progress, range }: { ch: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <span className="relative inline-block whitespace-pre">
      <span className="invisible">{ch}</span>
      <motion.span className="absolute left-0 top-0" style={{ opacity }}>
        {ch}
      </motion.span>
    </span>
  );
}

// Character-by-character scroll reveal: each letter brightens from 0.2 to 1 as the paragraph scrolls by.
export default function AnimatedText({ text, className, style }: { text: string; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.2'] });
  const words = text.split(' ');
  const total = text.length;
  let index = 0;
  return (
    <p ref={ref} className={className} style={style}>
      {words.map((word, wi) => {
        const start = index;
        index += word.length + 1;
        return (
          <span key={wi} className="inline-block whitespace-nowrap">
            {word.split('').map((ch, ci) => {
              const i = start + ci;
              return <Char key={ci} ch={ch} progress={scrollYProgress} range={[i / total, (i + 1) / total]} />;
            })}
            {wi < words.length - 1 && <Char ch=" " progress={scrollYProgress} range={[(start + word.length) / total, (start + word.length + 1) / total]} />}
          </span>
        );
      })}
    </p>
  );
}
