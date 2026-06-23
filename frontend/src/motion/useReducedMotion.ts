import { useEffect, useState } from 'react';
import { reducedMotionQuery } from './tokens';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(reducedMotionQuery).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(reducedMotionQuery);
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
