import { useRef, type ReactNode } from 'react';
import { gsap, useGSAP } from './gsap';
import { motion } from './tokens';
import { useReducedMotion } from './useReducedMotion';

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  as?: 'div' | 'section' | 'li';
}

/**
 * Scroll reveal with a hard reduced-motion path: content is placed at its final
 * state instantly instead of animating.
 */
export function Reveal({ children, className, delay = 0, distance = 24, as = 'div' }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      const element = ref.current;
      if (!element) return;

      if (reduced) {
        gsap.set(element, { opacity: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        element,
        { opacity: 0, y: distance },
        {
          opacity: 1,
          y: 0,
          duration: motion.fast,
          delay,
          ease: motion.ease.emphasized,
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
        },
      );
    },
    { scope: ref, dependencies: [reduced, delay, distance] },
  );

  const Tag = as;
  return (
    <Tag ref={ref as never} className={className} data-reveal>
      {children}
    </Tag>
  );
}
