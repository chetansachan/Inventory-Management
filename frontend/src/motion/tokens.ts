export const motion = {
  instant: 0.15,
  fast: 0.2,
  normal: 0.3,
  ease: {
    standard: 'power2.out',
    emphasized: 'expo.out',
    exit: 'power2.in',
    spring: 'elastic.out(1, 0.75)',
  },
} as const;

export const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

/** Pin and scrub only on desktop with motion allowed. */
export const pinnedMotionQuery = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';

/** Static final state: small screens, or any screen that asked for reduced motion. */
export const staticMotionQuery = '(max-width: 1023px), (prefers-reduced-motion: reduce)';
