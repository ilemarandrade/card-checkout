import { useEffect, useRef } from 'react';

import { Icon } from '@/shared/ui/atoms/Icon';

export interface ToastProps {
  message: string;
  onDismiss: () => void;
  /** Time on screen before `onDismiss` is called. */
  durationMs?: number;
}

/** Transient notice pinned to the foot of the viewport; dismisses itself. */
export function Toast({ message, onDismiss, durationMs = 5000 }: ToastProps) {
  // The latest callback is read when the timer fires, so a new function does not restart it.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const timer = setTimeout(() => {
      dismiss.current();
    }, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [durationMs]);

  return (
    <div
      role="status"
      className="text-neutral-0 tablet:mx-auto tablet:max-w-md z-60 fixed inset-x-4 bottom-4 flex items-center gap-2 rounded-md bg-neutral-900 px-4 py-3 text-sm shadow-lg"
    >
      <Icon name="check" />
      <span className="min-w-0">{message}</span>
    </div>
  );
}
