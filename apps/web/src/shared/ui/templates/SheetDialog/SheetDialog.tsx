import { useRef } from 'react';
import type { FormEvent, ReactNode } from 'react';

import { useFocusTrap } from '@/shared/lib/use-focus-trap';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Text } from '@/shared/ui/atoms/Text';

export interface SheetDialogProps {
  /** Step indicator, e.g. "Paso 2 de 2 · Resumen". The part before " · " is highlighted. */
  step: string;
  title: string;
  /** Id of the title, which names the dialog. */
  titleId: string;
  onClose: () => void;
  /** Blocks the close button, Escape and the backdrop (for example while a request is in flight). */
  closeDisabled?: boolean;
  /** Whether a click on the backdrop closes the dialog. */
  closeOnBackdrop?: boolean;
  /** When given, the dialog content is a `<form>` so the footer can hold the submit button. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** Bottom sheet on mobile, centred dialog from tablet. Mount it only while open: the focus trap starts on mount. */
export function SheetDialog({
  step,
  title,
  titleId,
  onClose,
  closeDisabled = false,
  closeOnBackdrop = true,
  onSubmit,
  children,
  footer,
}: SheetDialogProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [current, ...rest] = step.split(' · ');

  useFocusTrap(sheetRef, {
    active: true,
    onEscape: () => {
      if (!closeDisabled) onClose();
    },
  });

  const content = (
    <>
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0">
          <span className="flex flex-wrap gap-x-2 text-xs font-medium text-neutral-500">
            <b className="font-bold text-neutral-900">{current}</b>
            {rest.length > 0 ? <span>· {rest.join(' · ')}</span> : null}
          </span>
          <Text as="h2" size="xl" id={titleId}>
            {title}
          </Text>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={closeDisabled}
          aria-label="Cerrar"
          className="focus-visible:outline-primary-500 focus-visible:outline-3 inline-flex size-11 flex-none items-center justify-center rounded-full bg-neutral-100 text-neutral-900 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-2">
        {children}
      </div>
      {footer ? (
        <div className="bg-neutral-0 border-t border-neutral-100 px-4 pb-4 pt-3">{footer}</div>
      ) : null}
    </>
  );

  return (
    <div className="tablet:items-center fixed inset-0 z-50 flex items-end justify-center">
      <div
        data-backdrop=""
        aria-hidden="true"
        onClick={() => {
          if (closeOnBackdrop && !closeDisabled) onClose();
        }}
        className="absolute inset-0 z-40 bg-neutral-900/55"
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-neutral-0 tablet:h-auto tablet:max-h-11/12 tablet:max-w-lg tablet:rounded-lg h-11/12 relative z-50 flex w-full flex-col overflow-hidden rounded-t-lg shadow-lg"
      >
        {onSubmit ? (
          <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </div>
  );
}
