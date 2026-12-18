import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

import { formatCOP } from '@/shared/lib/format-cop';
import { Button } from '@/shared/ui/atoms/Button';
import { CardBrandLogo } from '@/shared/ui/atoms/CardBrandLogo';
import type { CardBrandLogoProps } from '@/shared/ui/atoms/CardBrandLogo';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Text } from '@/shared/ui/atoms/Text';
import { SummaryRow } from '@/shared/ui/molecules/SummaryRow';
import { SheetDialog } from '@/shared/ui/templates/SheetDialog';

export interface SummaryBackdropProps {
  product: { name: string; imageUrl: string; priceCents: number };
  quantity: number;
  summary: { baseFeeCents: number; deliveryFeeCents: number; totalCents: number };
  card: { brand: CardBrandLogoProps['brand']; last4: string; installments: number };
  delivery: { address: string; city: string; department: string };
  /** Name, phone and email saved with the delivery; the lines are omitted when `null`. */
  customer?: { fullName: string; phone: string; email: string } | null;
  /** Page shown dimmed behind the dialog; defaults to the product image. */
  background?: ReactNode;
  paying: boolean;
  /** Payment error to show above the action; the button stays enabled to retry. */
  error?: string | null;
  onPay: () => void;
  onEdit: () => void;
  /** Back to the product; blocked while paying. */
  onClose: () => void;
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
  customer = null,
  background,
  paying,
  error = null,
  onPay,
  onEdit,
  onClose,
}: SummaryBackdropProps) {
  const backgroundRef = useRef<HTMLDivElement>(null);
  // React 18 does not know the boolean `inert`: set it on the node so the page behind is not focusable.
  useEffect(() => {
    backgroundRef.current?.setAttribute('inert', '');
  }, []);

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

  const footer = (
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
  );

  return (
    <>
      <div
        ref={backgroundRef}
        data-background=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden bg-neutral-50"
      >
        {background ?? (
          <div className="flex flex-col opacity-60">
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
        )}
      </div>
      <SheetDialog
        step="Paso 2 de 2 · Resumen"
        title="Resumen de tu compra"
        titleId="summary-title"
        onClose={onClose}
        closeDisabled={paying}
        footer={footer}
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
            {customer ? (
              <>
                <strong>{customer.fullName}</strong>
                <br />
              </>
            ) : null}
            {delivery.address}
            <br />
            {delivery.city}, {delivery.department}
            {customer ? (
              <>
                <br />
                {customer.phone}
                <br />
                {customer.email}
              </>
            ) : null}
          </Text>
        </Box>
      </SheetDialog>
    </>
  );
}
