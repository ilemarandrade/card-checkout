import type { ReactNode } from 'react';

import { Text } from '@/shared/ui/atoms/Text';

export interface MobileLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Page frame: brand bar, then the page title and a centred content column. The `<main>` lives in `App`. */
export function MobileLayout({ title, subtitle, children }: MobileLayoutProps) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-neutral-0 border-b border-neutral-100">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 font-bold text-neutral-900">
          <span aria-hidden="true" className="bg-accent-500 size-6 rounded-sm" />
          <span>Tienda</span>
          <span className="flex-1" />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
        <div>
          <Text as="h1" size="2xl" weight="bold" className="break-words leading-tight">
            {title}
          </Text>
          {subtitle ? (
            <Text size="sm" tone="soft">
              {subtitle}
            </Text>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
