import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import { motion } from './tokens';
import { useReducedMotion } from './useReducedMotion';

interface CountUpProps {
  value: number;
  className?: string;
  format?: (value: number) => string;
}

/** Counts up once on mount, then stays put. Announced by the surrounding text. */
export function CountUp({ value, className, format = (next) => String(next) }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      const element = ref.current;
      if (!element) return;

      if (reduced) {
        element.textContent = format(value);
        return;
      }

      const counter = { current: 0 };
      gsap.to(counter, {
        current: value,
        duration: motion.fast,
        ease: motion.ease.standard,
        onUpdate: () => {
          element.textContent = format(Math.round(counter.current));
        },
      });
    },
    { scope: ref, dependencies: [value, reduced] },
  );

  return (
    <span ref={ref} className={className} aria-hidden="true">
      {format(value)}
    </span>
  );
}
