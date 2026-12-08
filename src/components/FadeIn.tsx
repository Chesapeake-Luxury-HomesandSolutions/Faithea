import { motion } from 'framer-motion';
import { useMemo, type ElementType, type ReactNode, type CSSProperties } from 'react';

type Props = {
  as?: ElementType;
  children?: ReactNode;
  delay?: number;
  duration?: number;
  x?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  id?: string;
};

const cache = new Map<ElementType, ReturnType<typeof motion.create>>();
function motionFor(tag: ElementType) {
  let m = cache.get(tag);
  if (!m) {
    m = motion.create(tag as string);
    cache.set(tag, m);
  }
  return m;
}

export default function FadeIn({ as = 'div', children, delay = 0, duration = 0.7, x = 0, y = 30, className, style, id }: Props) {
  const Comp = useMemo(() => motionFor(as), [as]) as React.ComponentType<Record<string, unknown>>;
  return (
    <Comp
      id={id}
      className={className}
      style={style}
      initial={{ opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: '50px', amount: 0 }}
      transition={{ duration, delay, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {children}
    </Comp>
  );
}
