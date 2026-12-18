import { useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '@/app/store/hooks';
import { ProductScreen, fetchProductById, fetchProducts, selectProductById } from '@/catalog';
import { SummaryBackdrop } from '@/checkout/components/SummaryBackdrop';
import { selectSummary } from '@/checkout/store/checkout.selectors';
import {
  clearIdempotencyKey,
  editCheckoutData,
  fetchCheckoutConfig,
  goToStep,
  selectCheckout,
} from '@/checkout/store/checkout.slice';
import { Button } from '@/shared/ui/atoms/Button';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { MobileLayout } from '@/shared/ui/templates/MobileLayout';
import { resetTransaction, selectTransaction, submitPayment } from '@/transaction';

const PAYMENT_ERROR = 'No pudimos procesar el pago. Intenta de nuevo.';
export const OUT_OF_STOCK_NOTICE = 'No hay stock suficiente';

/** Container of the summary: loads what a refresh lost, pays and routes by the outcome. */
export function SummaryScreen() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { productId, quantity, cardMeta, delivery, customer, config, configStatus } =
    useAppSelector(selectCheckout);
  const product = useAppSelector((state) =>
    productId === null ? undefined : selectProductById(state, productId),
  );
  const summary = useAppSelector(selectSummary, shallowEqual);
  const { submitting, error } = useAppSelector(selectTransaction);
  const [productFailed, setProductFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (productId !== null && !product) {
      void dispatch(fetchProductById(productId)).then((result) => {
        setProductFailed(fetchProductById.rejected.match(result));
      });
    }
    // `product` is intentionally omitted: it must be fetched once per attempt, not on every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, productId, attempt]);

  useEffect(() => {
    if (!config && configStatus === 'idle') void dispatch(fetchCheckoutConfig());
  }, [dispatch, config, configStatus]);

  const handlePay = async () => {
    const outcome = await dispatch(submitPayment());
    if (outcome === 'submitted') {
      void navigate('/checkout/result');
    } else if (outcome === 'out-of-stock') {
      dispatch(clearIdempotencyKey());
      dispatch(resetTransaction());
      dispatch(goToStep('PRODUCT'));
      void dispatch(fetchProducts());
      void navigate('/', { state: { notice: OUT_OF_STOCK_NOTICE } });
    }
  };

  const handleEdit = () => {
    dispatch(editCheckoutData());
    void navigate('/');
  };

  // Back to the product with the cart intact; the transaction is not touched.
  const handleClose = () => {
    dispatch(goToStep('PRODUCT'));
    void navigate('/');
  };

  const loadFailed = productFailed || configStatus === 'failed';
  if (!product || !config || !summary || !cardMeta || !delivery) {
    return (
      <MobileLayout title="Resumen de tu compra">
        {loadFailed && (!product || !config) ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <Text weight="bold">No pudimos cargar el resumen</Text>
            <Text tone="soft" size="sm">
              Revisa tu conexión e intenta de nuevo.
            </Text>
            <Button
              variant="primary"
              onClick={() => {
                setProductFailed(false);
                setAttempt((n) => n + 1);
                if (configStatus === 'failed') void dispatch(fetchCheckoutConfig());
              }}
            >
              Reintentar
            </Button>
          </div>
        ) : (
          <div className="flex justify-center py-8">
            <Spinner size="lg" label="Cargando el resumen" />
          </div>
        )}
      </MobileLayout>
    );
  }

  return (
    <SummaryBackdrop
      product={{ name: product.name, imageUrl: product.imageUrl, priceCents: product.priceInCents }}
      quantity={quantity}
      summary={{
        baseFeeCents: summary.baseFeeInCents,
        deliveryFeeCents: summary.deliveryFeeInCents,
        totalCents: summary.totalInCents,
      }}
      card={{ brand: cardMeta.brand, last4: cardMeta.last4, installments: cardMeta.installments }}
      delivery={{ address: delivery.addressLine, city: delivery.city, department: delivery.region }}
      customer={customer}
      background={
        <div className="pointer-events-none opacity-60">
          <ProductScreen />
        </div>
      }
      paying={submitting}
      error={error && error.code !== 'OUT_OF_STOCK' ? PAYMENT_ERROR : null}
      onPay={() => void handlePay()}
      onEdit={handleEdit}
      onClose={handleClose}
    />
  );
}
