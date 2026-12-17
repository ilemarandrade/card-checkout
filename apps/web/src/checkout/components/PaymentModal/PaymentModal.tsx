import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '@/app/store/hooks';
import { CardForm } from '@/checkout/components/CardForm';
import { DeliveryForm } from '@/checkout/components/DeliveryForm';
import { cardSchema, deliverySchema } from '@/checkout/schemas';
import type { CardFormValues, DeliveryFormValues } from '@/checkout/schemas';
import {
  fetchCheckoutConfig,
  selectCheckout,
  tokenizeAndSave,
} from '@/checkout/store/checkout.slice';
import type { CheckoutState } from '@/checkout/store/checkout.slice';
import { useFocusTrap } from '@/shared/lib/use-focus-trap';
import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';

export interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
}

type PaymentFormValues = CardFormValues & DeliveryFormValues;

const resolver = zodResolver(cardSchema.and(deliverySchema));

function initialValues(
  customer: CheckoutState['customer'],
  delivery: CheckoutState['delivery'],
): PaymentFormValues {
  return {
    number: '',
    holder: '',
    expiry: '',
    cvc: '',
    installments: 1,
    fullName: customer?.fullName ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
    addressLine: delivery?.addressLine ?? '',
    city: delivery?.city ?? '',
    region: delivery?.region ?? '',
    acceptTerms: delivery !== null,
  };
}

/** Bottom sheet on mobile, centered from tablet. Mounted only while open so the focus trap and the form start fresh. */
export function PaymentModal({ open, onClose }: PaymentModalProps) {
  return open ? <PaymentSheet onClose={onClose} /> : null;
}

function PaymentSheet({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { config, configStatus, tokenizeStatus, customer, delivery } =
    useAppSelector(selectCheckout);
  const titleId = useId();
  const termsErrorId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  // Delivery already saved when the sheet opens: back from a refresh or from "Editar datos".
  const [recovered] = useState(() => delivery !== null);

  const methods = useForm<PaymentFormValues>({
    resolver,
    mode: 'onTouched',
    defaultValues: initialValues(customer, delivery),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = methods;

  useEffect(() => {
    if (configStatus === 'idle') void dispatch(fetchCheckoutConfig());
  }, [dispatch, configStatus]);

  const tokenizing = tokenizeStatus === 'loading';
  // Closing mid-request would unmount the sheet and navigate from a dead component.
  useFocusTrap(sheetRef, {
    active: true,
    onEscape: () => {
      if (!tokenizing) onClose();
    },
  });
  const failed = tokenizeStatus === 'failed';

  const onSubmit = handleSubmit(async (values) => {
    const ok = await dispatch(tokenizeAndSave({ card: values, delivery: values }));
    if (ok) void navigate('/checkout/summary');
  });

  let body;
  if (!config) {
    body =
      configStatus === 'failed' ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <Text weight="bold">No pudimos cargar la configuración del pago</Text>
          <Text tone="soft" size="sm">
            Revisa tu conexión e intenta de nuevo.
          </Text>
          <Button variant="primary" onClick={() => void dispatch(fetchCheckoutConfig())}>
            Reintentar
          </Button>
        </div>
      ) : (
        <div className="flex justify-center py-8">
          <Spinner size="lg" label="Cargando el pago" />
        </div>
      );
  } else {
    const { acceptancePermalink, personalDataPermalink } = config.acceptance;
    const linkClasses = 'text-primary-600 font-medium underline';
    body = (
      <>
        {recovered ? (
          <div
            role="status"
            className="bg-primary-50 text-primary-700 flex items-start gap-3 rounded-md px-4 py-3 text-sm"
          >
            <Icon name="lock" />
            <div className="min-w-0">
              <strong className="block">Recuperamos tus datos de entrega.</strong>
              <span>Por seguridad, vuelve a ingresar los datos de la tarjeta.</span>
            </div>
          </div>
        ) : null}
        {failed ? (
          <div
            role="alert"
            className="bg-neutral-0 text-danger-500 ring-danger-500 flex items-start gap-3 rounded-md px-4 py-3 text-sm ring-1 ring-inset"
          >
            <Icon name="alert" />
            <div className="min-w-0 text-neutral-900">
              <strong className="block">No pudimos validar tu tarjeta.</strong>
              <span>Revisa los datos o intenta con otra tarjeta.</span>
            </div>
          </div>
        ) : null}
        <CardForm disabled={tokenizing} />
        <DeliveryForm disabled={tokenizing} />
        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-3 text-sm leading-snug">
            <input
              type="checkbox"
              {...register('acceptTerms')}
              disabled={tokenizing}
              aria-invalid={errors.acceptTerms ? 'true' : undefined}
              aria-describedby={errors.acceptTerms ? termsErrorId : undefined}
              className="accent-primary-500 m-0 size-6 flex-none"
            />
            <span className="min-w-0">
              Acepto los{' '}
              <a
                href={acceptancePermalink}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClasses}
              >
                términos y condiciones
              </a>{' '}
              y autorizo el{' '}
              <a
                href={personalDataPermalink}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClasses}
              >
                tratamiento de mis datos personales
              </a>
              .
            </span>
          </label>
          {errors.acceptTerms ? (
            <span
              id={termsErrorId}
              role="alert"
              className="text-danger-500 flex items-start gap-1 text-xs font-medium leading-snug"
            >
              <Icon name="alert" />
              <span className="min-w-0 break-words">{errors.acceptTerms.message}</span>
            </span>
          ) : null}
        </div>
      </>
    );
  }

  return (
    <div className="tablet:items-center fixed inset-0 z-50 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 z-40 bg-neutral-900/55" />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-neutral-0 tablet:h-auto tablet:max-h-11/12 tablet:max-w-lg tablet:rounded-lg h-11/12 relative z-50 flex w-full flex-col overflow-hidden rounded-t-lg shadow-lg"
      >
        <FormProvider {...methods}>
          <form
            noValidate
            onSubmit={(event) => void onSubmit(event)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
              <div className="min-w-0">
                <span className="flex gap-2 text-xs font-medium text-neutral-500">
                  <b className="font-bold text-neutral-900">Paso 1 de 2</b> · Pago y entrega
                </span>
                <Text as="h2" size="xl" id={titleId}>
                  Paga con tarjeta
                </Text>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={tokenizing}
                aria-label="Cerrar"
                className="focus-visible:outline-primary-500 focus-visible:outline-3 inline-flex size-11 flex-none items-center justify-center rounded-full bg-neutral-100 text-neutral-900 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 pt-2">
              {body}
            </div>
            {config ? (
              <div className="bg-neutral-0 border-t border-neutral-100 px-4 pb-4 pt-3">
                <Button type="submit" variant="primary" fullWidth loading={tokenizing}>
                  {tokenizing
                    ? 'Validando tarjeta…'
                    : failed
                      ? 'Reintentar'
                      : 'Continuar al resumen'}
                </Button>
              </div>
            ) : null}
          </form>
        </FormProvider>
      </div>
    </div>
  );
}
