import type { ReactNode } from 'react';

import { Text } from '@/shared/ui/atoms/Text';

export interface MobileLayoutProps {
  title: string;
  children: ReactNode;
}

/** Page frame: top bar with the title and a centred content column. The `<main>` lives in `App`. */
export function MobileLayout({ title, children }: MobileLayoutProps) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-neutral-0 flex h-14 items-center border-b border-neutral-100 px-4">
        <Text as="h1" size="lg" className="mx-auto w-full max-w-6xl break-words">
          {title}
        </Text>
      </header>
      <div className="mx-auto w-full max-w-6xl p-4">{children}</div>
    </div>
  );
}
