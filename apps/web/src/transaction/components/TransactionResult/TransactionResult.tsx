import { useEffect, useRef } from 'react';

import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import type { IconName } from '@/shared/ui/atoms/Icon';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { SummaryRow } from '@/shared/ui/molecules/SummaryRow';
import { MobileLayout } from '@/shared/ui/templates/MobileLayout';
import type { TransactionStatus } from '@/transaction/api/transaction-api';

export interface TransactionResultProps {
  status: TransactionStatus;
  /** Polling gave up while the transaction is still `PENDING`. */
  pollingTimedOut: boolean;
  /** `null` when the API did not return it (for example a 502 without details). */
  reference: string | null;
  /** Amount in COP cents. */
  totalInCents: number | null;
  /** ISO 8601 UTC. */
  createdAt: string | null;
  onBack: () => void;
  onUseAnotherCard: () => void;
}

interface Variant {
  title: string;
  text: string;
  icon: IconName | null;
  /** Circle background and glyph colour. */
  tone: string;
  /** Inner ring of the declined and verifying circles. */
  ring: string;
  showDetails: boolean;
}

const declinedTone = 'bg-neutral-0 text-danger-500';
const declinedRing = 'ring-3 ring-inset ring-danger-500';

function variantFor(status: TransactionStatus, pollingTimedOut: boolean): Variant {
  switch (status) {
    case 'APPROVED':
      return {
        title: '¡Pago aprobado!',
        text: 'Tu pedido está confirmado.',
        icon: 'check',
        tone: 'bg-accent-500 text-neutral-900',
        ring: '',
        showDetails: true,
      };
    case 'DECLINED':
      return {
        title: 'Pago rechazado',
        text: 'Motivo: La entidad financiera rechazó el pago.',
        icon: 'close',
        tone: declinedTone,
        ring: declinedRing,
        showDetails: true,
      };
    case 'VOIDED':
      return {
        title: 'Pago rechazado',
        text: 'Motivo: El pago fue anulado.',
        icon: 'close',
        tone: declinedTone,
        ring: declinedRing,
        showDetails: true,
      };
    case 'ERROR':
      return {
        title: 'No pudimos procesar el pago',
        text: 'Ocurrió un error inesperado. Intenta de nuevo en unos minutos.',
        icon: 'alert',
        tone: 'bg-neutral-100 text-danger-500',
        ring: '',
        showDetails: false,
      };
    case 'PENDING':
      return pollingTimedOut
        ? {
            title: 'Pago en verificación',
            text: 'Tu pago sigue en revisión. Guarda esta referencia para consultarlo más tarde:',
            icon: 'clock',
            tone: 'bg-neutral-0 text-warning-500',
            ring: 'ring-3 ring-inset ring-warning-500',
            showDetails: true,
          }
        : {
            title: 'Estamos confirmando tu pago',
            text: 'Esto puede tardar unos segundos. No cierres esta ventana.',
            icon: null,
            tone: 'bg-primary-50 text-primary-600',
            ring: '',
            showDetails: false,
          };
  }
}

const dateFormat = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

/** Result of the payment: icon and colour per status, the details and the way back. Presentational. */
export function TransactionResult({
  status,
  pollingTimedOut,
  reference,
  totalInCents,
  createdAt,
  onBack,
  onUseAnotherCard,
}: TransactionResultProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const variant = variantFor(status, pollingTimedOut);
  const waiting = status === 'PENDING' && !pollingTimedOut;
  const canRetry = status === 'DECLINED' || status === 'VOIDED';

  useEffect(() => {
    titleRef.current?.focus();
  }, [variant.title]);

  return (
    <MobileLayout brandLabel="Resultado" centered>
      <section
        aria-busy={waiting ? 'true' : undefined}
        className="tablet:bg-neutral-0 tablet:rounded-lg tablet:p-8 tablet:shadow-md flex w-full max-w-md flex-col items-center gap-4 text-center"
      >
        <div
          className={`rounded-pill size-18 flex flex-none items-center justify-center ${variant.tone} ${variant.ring}`}
        >
          {variant.icon ? (
            <Icon name={variant.icon} size="lg" />
          ) : (
            <Spinner label="Confirmando el pago" size="lg" />
          )}
        </div>
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="m-0 break-words text-2xl font-bold leading-tight text-neutral-900 outline-none"
        >
          {variant.title}
        </h1>
        <Text tone="soft" className="m-0 break-words">
          {variant.text}
        </Text>
        {variant.showDetails &&
        (reference !== null || totalInCents !== null || createdAt !== null) ? (
          <dl className="bg-neutral-0 m-0 flex w-full flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-300 px-4 text-left">
            {reference !== null ? (
              <div className="flex flex-col gap-1 py-2 text-sm">
                <dt className="text-neutral-700">Referencia</dt>
                <dd className="font-code m-0 break-all font-medium">{reference}</dd>
              </div>
            ) : null}
            {totalInCents !== null ? <SummaryRow label="Monto" cents={totalInCents} /> : null}
            {createdAt !== null ? (
              <div className="flex justify-between gap-4 py-2 text-sm">
                <dt className="text-neutral-700">Fecha</dt>
                <dd className="m-0 text-right font-medium">
                  {dateFormat.format(new Date(createdAt))}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {waiting ? null : (
          <div className="flex w-full flex-col gap-2">
            <Button variant="primary" fullWidth onClick={onBack}>
              Volver al producto
            </Button>
            {canRetry ? (
              <Button variant="secondary" fullWidth onClick={onUseAnotherCard}>
                Usar otra tarjeta
              </Button>
            ) : null}
          </div>
        )}
      </section>
    </MobileLayout>
  );
}
