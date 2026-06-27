import { Hero } from '@/components/motion/Hero';
import { LedgerStory } from '@/components/motion/LedgerStory';
import { ConcurrencyDemo } from '@/components/motion/ConcurrencyDemo';
import { FeatureGrid } from '@/components/motion/FeatureGrid';
import { CodeSection } from '@/components/motion/CodeSection';
import { ClosingCta } from '@/components/motion/ClosingCta';

export function HomePage() {
  return (
    <>
      <Hero />
      <LedgerStory />
      <ConcurrencyDemo />
      <FeatureGrid />
      <CodeSection />
      <ClosingCta />
    </>
  );
}
