import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Tabs({ children, defaultValue }: { children: ReactNode; defaultValue: string }) {
  return (
    <TabsPrimitive.Root defaultValue={defaultValue} className="grid gap-4">
      {children}
    </TabsPrimitive.Root>
  );
}

export function TabList({ children, label }: { children: ReactNode; label: string }) {
  return (
    <TabsPrimitive.List
      aria-label={label}
      className="flex flex-wrap gap-1 border-b border-line-subtle"
    >
      {children}
    </TabsPrimitive.List>
  );
}

export function Tab({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn(
        'min-h-control rounded-t-xs border-b-2 border-transparent px-3 py-1 text-md text-ink-subtle transition-colors',
        'hover:bg-accent hover:text-ink',
        'data-[state=active]:border-ink data-[state=active]:text-ink',
      )}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export function TabPanel({ value, children }: { value: string; children: ReactNode }) {
  return <TabsPrimitive.Content value={value}>{children}</TabsPrimitive.Content>;
}
