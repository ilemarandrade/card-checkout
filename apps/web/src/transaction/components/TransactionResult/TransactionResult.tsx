import { useEffect, useId } from 'react';

import { formatCOP } from '@/shared/lib/format-cop';
import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import type { IconName } from '@/shared/ui/atoms/Icon';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { CheckoutLayout } from '@/shared/ui/templates/CheckoutLayout';
import type { TransactionStatus } from '@/transaction/api/transaction-api';

export interface TransactionResultProps {
  status: TransactionStatus;
  /** Polling gave up while the transaction is still `PENDING`. */
  pollingTimedOut: boolean;
  reference: string;
  /** Amount in COP cents. */
  totalInCents: number;
  /** ISO 8601 UTC. */
  createdAt: string;
  onBack: () => void;
  onUseAnotherCard: () => void;
}

interface Variant {
  title: string;
  text: string;
  icon: IconName | null;
  tone: string;
}

function variantFor(status: TransactionStatus, pollingTimedOut: boolean): Variant {
  switch (status) {
    case 'APPROVED':
      return {
        title: '¡Pago aprobado!',
        text: 'Tu pedido está confirmado.',
        icon: 'check',
        tone: 'bg-primary-50 text-success-500',
      };
    case 'DECLINED':
      return {
        title: 'Pago rechazado',
        text: 'Motivo: La entidad financiera rechazó el pago.',
        icon: 'error',
        tone: 'bg-neutral-100 text-danger-500',
      };
    case 'VOIDED':
      return {
        title: 'Pago rechazado',
        text: 'Motivo: El pago fue anulado.',
        icon: 'error',
        tone: 'bg-neutral-100 text-danger-500',
      };
    case 'ERROR':
      return {
        title: 'No pudimos procesar el pago',
        text: 'Ocurrió un error inesperado. Intenta de nuevo en unos minutos.',
        icon: 'alert',
        tone: 'bg-neutral-100 text-danger-500',
      };
    case 'PENDING':
      return pollingTimedOut
        ? {
            title: 'Pago en verificación',
            text: 'Tu pago sigue en revisión. Guarda esta referencia para consultarlo más tarde:',
            icon: 'clock',
            tone: 'bg-neutral-100 text-warning-500',
          }
        : {
            title: 'Estamos confirmando tu pago',
            text: 'Esto puede tardar unos segundos. No cierres esta ventana.',
            icon: null,
            tone: 'bg-neutral-100 text-primary-500',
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
  const titleId = useId();
  const variant = variantFor(status, pollingTimedOut);
  const waiting = status === 'PENDING' && !pollingTimedOut;
  const canRetry = status === 'DECLINED' || status === 'VOIDED';

  useEffect(() => {
    document.getElementById(titleId)?.focus();
  }, [titleId, variant.title]);

  const action = waiting ? null : (
    <div className="flex flex-col gap-2">
      <Button variant="primary" fullWidth onClick={onBack}>
        Volver al producto
      </Button>
      {canRetry ? (
        <Button variant="ghost" fullWidth onClick={onUseAnotherCard}>
          Usar otra tarjeta
        </Button>
      ) : null}
    </div>
  );

  return (
    <CheckoutLayout step="Resultado" title="Resultado del pago" action={action}>
      <section
        aria-busy={waiting ? 'true' : undefined}
        className="flex flex-col items-center gap-3 pt-4 text-center"
      >
        <div className={`rounded-pill flex size-16 items-center justify-center ${variant.tone}`}>
          {variant.icon ? (
            <Icon name={variant.icon} size="lg" />
          ) : (
            <Spinner label="Confirmando el pago" size="lg" />
          )}
        </div>
        <Text
          as="h2"
          id={titleId}
          tabIndex={-1}
          size="2xl"
          weight="bold"
          className="m-0 leading-tight outline-none"
        >
          {variant.title}
        </Text>
        <Text tone="soft" className="m-0">
          {variant.text}
        </Text>
      </section>
      <dl className="m-0 flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-300 px-4">
        <div className="flex flex-col gap-1 py-2 text-sm">
          <dt className="text-neutral-700">Referencia</dt>
          <dd className="m-0 break-all font-medium tabular-nums">{reference}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2 text-sm">
          <dt className="text-neutral-700">Monto</dt>
          <dd className="m-0 whitespace-nowrap text-right font-medium tabular-nums">
            {formatCOP(totalInCents)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 py-2 text-sm">
          <dt className="text-neutral-700">Fecha</dt>
          <dd className="m-0 text-right font-medium">{dateFormat.format(new Date(createdAt))}</dd>
        </div>
      </dl>
    </CheckoutLayout>
  );
}
