import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';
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
import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { SheetDialog } from '@/shared/ui/templates/SheetDialog';

export interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
}

type PaymentFormValues = CardFormValues & DeliveryFormValues;

const resolver = zodResolver(cardSchema.and(deliverySchema));

/** Top-to-bottom order on screen: react-hook-form would follow registration order, which puts the checkbox first. */
const FIELD_LABEL = {
  number: 'Número de tarjeta',
  holder: 'Nombre en la tarjeta',
  expiry: 'Vence',
  cvc: 'CVC',
} as const;

const FIELD_ORDER: (keyof PaymentFormValues)[] = [
  'number',
  'holder',
  'expiry',
  'cvc',
  'installments',
  'fullName',
  'email',
  'phone',
  'addressLine',
  'city',
  'region',
  'acceptTerms',
];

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
  const { config, configStatus, tokenizeStatus, tokenizeError, customer, delivery } =
    useAppSelector(selectCheckout);
  const titleId = useId();
  const termsErrorId = useId();
  const failureRef = useRef<HTMLDivElement>(null);
  // Delivery already saved when the sheet opens: back from a refresh or from "Editar datos".
  const [recovered] = useState(() => delivery !== null);

  const methods = useForm<PaymentFormValues>({
    resolver,
    mode: 'onTouched',
    shouldFocusError: false,
    defaultValues: initialValues(customer, delivery),
  });
  const {
    register,
    handleSubmit,
    setFocus,
    setError,
    formState: { errors },
  } = methods;

  useEffect(() => {
    if (configStatus === 'idle') void dispatch(fetchCheckoutConfig());
  }, [dispatch, configStatus]);

  const tokenizing = tokenizeStatus === 'loading';
  const failed = tokenizeStatus === 'failed';
  // The provider named a field: mark it, focus it, and bring the alert above the fields into view.
  useEffect(() => {
    if (!failed) return;
    if (tokenizeError) {
      setError(tokenizeError.field, { type: 'server', message: tokenizeError.message });
      setFocus(tokenizeError.field);
    }
    failureRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [failed, tokenizeError, setError, setFocus]);

  const onValid = async (values: PaymentFormValues) => {
    const ok = await dispatch(tokenizeAndSave({ card: values, delivery: values }));
    if (ok) void navigate('/checkout/summary');
  };
  const onInvalid = (invalid: FieldErrors<PaymentFormValues>) => {
    const first = FIELD_ORDER.find((name) => invalid[name]);
    if (first) setFocus(first);
  };
  const onSubmit = handleSubmit(onValid, onInvalid);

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
            ref={failureRef}
            role="alert"
            className="bg-neutral-0 text-danger-500 ring-danger-500 flex items-start gap-3 rounded-md px-4 py-3 text-sm ring-1 ring-inset"
          >
            <Icon name="alert" />
            <div className="min-w-0 text-neutral-900">
              {tokenizeError ? (
                <>
                  <strong className="block">{FIELD_LABEL[tokenizeError.field]}</strong>
                  <span>{tokenizeError.message}</span>
                </>
              ) : (
                <>
                  <strong className="block">No pudimos validar tu tarjeta.</strong>
                  <span>Revisa los datos o intenta con otra tarjeta.</span>
                </>
              )}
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
    <FormProvider {...methods}>
      <SheetDialog
        step="Paso 1 de 2 · Pago y entrega"
        title="Paga con tarjeta"
        titleId={titleId}
        onClose={onClose}
        // Closing mid-request would unmount the sheet and navigate from a dead component.
        closeDisabled={tokenizing}
        closeOnBackdrop={false}
        onSubmit={(event) => void onSubmit(event)}
        footer={
          config ? (
            <Button type="submit" variant="primary" fullWidth loading={tokenizing}>
              {tokenizing ? 'Validando tarjeta…' : failed ? 'Reintentar' : 'Continuar al resumen'}
            </Button>
          ) : null
        }
      >
        {body}
      </SheetDialog>
    </FormProvider>
  );
}
