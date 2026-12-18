import type { ReactNode } from 'react';

import { Text } from '@/shared/ui/atoms/Text';

export interface MobileLayoutProps {
  /** Page title (the only `h1`). Omit it when the content carries its own heading. */
  title?: string;
  subtitle?: string;
  /** Text of the brand bar. */
  brandLabel?: string;
  /** Centres the content vertically and horizontally in the page. */
  centered?: boolean;
  children: ReactNode;
}

/** Page frame: brand bar, then the page title and a centred content column. The `<main>` lives in `App`. */
export function MobileLayout({
  title,
  subtitle,
  brandLabel = 'Tienda',
  centered = false,
  children,
}: MobileLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <header className="bg-neutral-0 border-b border-neutral-100">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 font-bold text-neutral-900">
          <span aria-hidden="true" className="bg-accent-500 size-6 rounded-sm" />
          <span>{brandLabel}</span>
          <span className="flex-1" />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0" />
          </svg>
        </div>
      </header>
      <div
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 p-4 ${centered ? 'items-center justify-center' : ''}`}
      >
        {title ? (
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
        ) : null}
        {children}
      </div>
    </div>
  );
}
