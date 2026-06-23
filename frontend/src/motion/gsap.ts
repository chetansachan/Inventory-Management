import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from './tokens';

// Registered exactly once for the whole app.
gsap.registerPlugin(useGSAP, ScrollTrigger, Flip);
gsap.defaults({ ease: motion.ease.standard, duration: motion.fast });

if (typeof document !== 'undefined') {
  document.documentElement.classList.add('js-motion');
}

export { gsap, ScrollTrigger, Flip, useGSAP };
