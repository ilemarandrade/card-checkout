import type { ReactNode } from 'react';

import { Text } from '@/shared/ui/atoms/Text';

export interface CheckoutLayoutProps {
  /** Step indicator, e.g. "Paso 2 de 2 · Resumen". The part before " · " is highlighted. */
  step: string;
  title: string;
  /** Id for the title, so a container can point `aria-labelledby` at it. */
  titleId?: string;
  children: ReactNode;
  /** Primary action, fixed at the foot and full width. */
  action: ReactNode;
}

/** Checkout step frame: step indicator and title, scrollable content and a fixed foot with the main action. */
export function CheckoutLayout({ step, title, titleId, children, action }: CheckoutLayoutProps) {
  const [current, ...rest] = step.split(' · ');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pb-2 pt-4">
        <p className="m-0 flex flex-wrap gap-x-2 text-xs font-medium text-neutral-500">
          <b className="font-bold text-neutral-900">{current}</b>
          {rest.length > 0 ? <span>· {rest.join(' · ')}</span> : null}
        </p>
        <Text as="h2" id={titleId} size="xl" weight="bold" className="m-0 leading-tight">
          {title}
        </Text>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-2">
        {children}
      </div>
      <div className="bg-neutral-0 border-t border-neutral-100 px-4 pb-4 pt-3">{action}</div>
    </div>
  );
}
