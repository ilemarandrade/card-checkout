import type { ReactNode } from 'react';

import { formatCOP } from '@/shared/lib/format-cop';
import { Button } from '@/shared/ui/atoms/Button';
import { CardBrandLogo } from '@/shared/ui/atoms/CardBrandLogo';
import type { CardBrandLogoProps } from '@/shared/ui/atoms/CardBrandLogo';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Text } from '@/shared/ui/atoms/Text';
import { SummaryRow } from '@/shared/ui/molecules/SummaryRow';
import { CheckoutLayout } from '@/shared/ui/templates/CheckoutLayout';

export interface SummaryBackdropProps {
  product: { name: string; imageUrl: string; priceCents: number };
  quantity: number;
  summary: { baseFeeCents: number; deliveryFeeCents: number; totalCents: number };
  card: { brand: CardBrandLogoProps['brand']; last4: string; installments: number };
  delivery: { address: string; city: string; department: string };
  paying: boolean;
  /** Payment error to show above the action; the button stays enabled to retry. */
  error?: string | null;
  onPay: () => void;
  onEdit: () => void;
}

function Box({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="bg-neutral-0 rounded-lg p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <Text as="h3" weight="bold" className="m-0">
          {title}
        </Text>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Pay summary sheet over the dimmed product. Presentational: the container wires the store. */
export function SummaryBackdrop({
  product,
  quantity,
  summary,
  card,
  delivery,
  paying,
  error = null,
  onPay,
  onEdit,
}: SummaryBackdropProps) {
  const installmentsLabel = `${card.installments} ${card.installments === 1 ? 'cuota' : 'cuotas'}`;

  const editButton = (
    <button
      type="button"
      disabled={paying}
      onClick={onEdit}
      className="text-primary-600 focus-visible:outline-3 focus-visible:outline-primary-500 min-h-11 py-2 text-sm font-medium underline focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:text-neutral-500"
    >
      Editar datos
    </button>
  );

  return (
    <div className="fixed inset-0 overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 flex flex-col bg-neutral-50 opacity-60">
        <img
          src={product.imageUrl}
          alt=""
          width={400}
          height={300}
          loading="lazy"
          decoding="async"
          className="aspect-4/3 w-full object-cover"
        />
        <p className="m-0 break-words p-4 text-lg font-bold text-neutral-900">{product.name}</p>
      </div>
      <div className="absolute inset-0 z-40 bg-neutral-900/55" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-title"
        className="bg-neutral-0 h-15/16 absolute inset-x-0 bottom-0 z-50 overflow-hidden rounded-t-lg shadow-lg"
      >
        <CheckoutLayout
          step="Paso 2 de 2 · Resumen"
          title="Resumen de tu compra"
          titleId="summary-title"
          action={
            <>
              {error ? (
                <div
                  role="alert"
                  className="bg-neutral-0 text-danger-500 ring-danger-500 mb-3 flex items-start gap-3 rounded-md px-4 py-3 text-sm ring-1 ring-inset"
                >
                  <Icon name="alert" />
                  <span className="min-w-0 break-words text-neutral-900">{error}</span>
                </div>
              ) : null}
              <Button variant="primary" fullWidth loading={paying} onClick={onPay}>
                {paying ? (
                  'Procesando pago…'
                ) : (
                  <>
                    <Icon name="lock" />
                    Pagar {formatCOP(summary.totalCents)}
                  </>
                )}
              </Button>
              <Text size="xs" tone="muted" className="mb-0 mt-2 text-center">
                Pago protegido. No guardamos los datos de tu tarjeta.
              </Text>
            </>
          }
        >
          <section className="bg-neutral-0 rounded-lg p-4 shadow-sm" aria-label="Detalle del pago">
            <dl className="m-0">
              <SummaryRow
                label={`${product.name} × ${quantity}`}
                cents={product.priceCents * quantity}
              />
              <SummaryRow label="Tarifa base" cents={summary.baseFeeCents} />
              <SummaryRow label="Tarifa de envío" cents={summary.deliveryFeeCents} />
              <SummaryRow label="Total" cents={summary.totalCents} emphasis />
            </dl>
          </section>
          <Box title="Tarjeta" action={editButton}>
            <div className="flex items-center gap-3 font-medium tabular-nums">
              <CardBrandLogo brand={card.brand} />
              <span>•••• {card.last4}</span>
              <Text as="span" size="xs" tone="muted" weight="regular">
                · {installmentsLabel}
              </Text>
            </div>
          </Box>
          <Box title="Entrega" action={editButton}>
            <Text size="sm" className="m-0 break-words">
              {delivery.address}
              <br />
              {delivery.city}, {delivery.department}
            </Text>
          </Box>
        </CheckoutLayout>
      </div>
    </div>
  );
}
