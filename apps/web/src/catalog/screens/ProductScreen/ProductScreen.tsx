import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '@/app/store/hooks';
import { ProductCard } from '@/catalog/components/ProductCard';
import {
  dismissPurchaseToast,
  fetchMoreProducts,
  fetchProducts,
  selectCatalogError,
  selectCatalogStatus,
  selectHasMoreProducts,
  selectProducts,
  selectPurchaseToast,
} from '@/catalog/store/catalog.slice';
import { PaymentModal, goToStep, selectCheckout, startCheckout } from '@/checkout';
import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import { Spinner } from '@/shared/ui/atoms/Spinner';
import { Text } from '@/shared/ui/atoms/Text';
import { Toast } from '@/shared/ui/molecules/Toast';
import { MobileLayout } from '@/shared/ui/templates/MobileLayout';

export function ProductScreen() {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectCatalogStatus);
  const error = useAppSelector(selectCatalogError);
  const hasMore = useAppSelector(selectHasMoreProducts);
  const checkout = useAppSelector(selectCheckout);
  const purchaseToast = useAppSelector(selectPurchaseToast);
  // Set by the summary when the stock ran out: the list reloads and the reason is shown.
  const location = useLocation();
  const navigate = useNavigate();
  const [notice] = useState(() => (location.state as { notice?: string } | null)?.notice);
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

  // The notice is read once: clear it from the history entry so a refresh or "back" does not repeat it.
  useEffect(() => {
    if (notice) void navigate('/', { replace: true, state: null });
  }, [navigate, notice]);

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
        <ul className="tablet:grid-cols-2 grid grid-cols-1 gap-4 lg:grid-cols-3">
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
      {notice ? (
        <div
          role="alert"
          className="bg-neutral-0 text-danger-500 ring-danger-500 flex items-start gap-3 rounded-md px-4 py-3 text-sm ring-1 ring-inset"
        >
          <Icon name="alert" />
          <span className="min-w-0 text-neutral-900">{notice}</span>
        </div>
      ) : null}
      {body}
      <PaymentModal open={modalOpen} onClose={handleClose} />
      {purchaseToast ? (
        <Toast
          message="Compra confirmada. El stock ya se actualizó."
          onDismiss={() => dispatch(dismissPurchaseToast())}
        />
      ) : null}
    </MobileLayout>
  );
}
