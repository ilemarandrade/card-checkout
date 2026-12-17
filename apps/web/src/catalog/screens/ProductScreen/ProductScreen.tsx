import { useEffect, useState } from 'react';

import { useAppDispatch, useAppSelector } from '@/app/store';
import { ProductCard } from '@/catalog/components/ProductCard';
import {
  fetchMoreProducts,
  fetchProducts,
  selectCatalogError,
  selectCatalogStatus,
  selectHasMoreProducts,
  selectProducts,
} from '@/catalog/store/catalog.slice';
import { PaymentModal, goToStep, selectCheckout, startCheckout } from '@/checkout';
import { Button } from '@/shared/ui/atoms/Button';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { MobileLayout } from '@/shared/ui/templates/MobileLayout';

export function ProductScreen() {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectCatalogStatus);
  const error = useAppSelector(selectCatalogError);
  const hasMore = useAppSelector(selectHasMoreProducts);
  const checkout = useAppSelector(selectCheckout);
  // Back from a refresh or from "Editar datos": the sheet reopens with the saved delivery.
  const [modalOpen, setModalOpen] = useState(
    () => checkout.step === 'PAYMENT_FORM' && checkout.delivery !== null,
  );

  const handlePay = (productId: string, quantity: number) => {
    dispatch(startCheckout({ productId, quantity }));
    setModalOpen(true);
  };

  const handleClose = () => {
    setModalOpen(false);
    dispatch(goToStep('PRODUCT'));
  };

  useEffect(() => {
    if (status === 'idle') void dispatch(fetchProducts());
  }, [dispatch, status]);

  const hasProducts = products.length > 0;
  const initialLoading = status === 'idle' || (status === 'loading' && !hasProducts);

  let body;
  if (initialLoading) {
    body = (
      <div className="flex justify-center py-8">
        <Spinner size="lg" label="Cargando productos" />
      </div>
    );
  } else if (status === 'failed' && !hasProducts) {
    body = (
      <div role="alert" className="flex flex-col items-start gap-3">
        <Text weight="bold">No pudimos cargar los productos</Text>
        <Text tone="danger">{error?.message}</Text>
        <Button variant="primary" onClick={() => void dispatch(fetchProducts())}>
          Reintentar
        </Button>
      </div>
    );
  } else if (!hasProducts) {
    body = <Text tone="soft">No hay productos disponibles</Text>;
  } else {
    body = (
      <>
        <ul className="tablet:grid-cols-2 grid grid-cols-1 gap-4">
          {products.map((product, index) => (
            <li key={product.id} className="flex flex-col">
              <ProductCard
                product={product}
                priority={index === 0}
                onPay={(quantity) => {
                  handlePay(product.id, quantity);
                }}
              />
            </li>
          ))}
        </ul>
        {status === 'failed' ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <Text tone="danger">{error?.message}</Text>
            <Button variant="secondary" onClick={() => void dispatch(fetchMoreProducts())}>
              Reintentar
            </Button>
          </div>
        ) : hasMore ? (
          <Button
            variant="secondary"
            fullWidth
            loading={status === 'loadingMore'}
            onClick={() => void dispatch(fetchMoreProducts())}
          >
            Ver más productos
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <MobileLayout title="Productos">
      {body}
      <PaymentModal open={modalOpen} onClose={handleClose} />
    </MobileLayout>
  );
}
