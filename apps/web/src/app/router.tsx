import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import { useAppSelector } from '@/app/store/hooks';
import { ProductScreen } from '@/catalog/screens/ProductScreen';
import { SummaryScreen } from '@/checkout/screens/SummaryScreen';
import { ResultScreen } from '@/transaction/screens/ResultScreen';

/** The summary needs a tokenized card and a product; otherwise back to the start. */
function RequireSummaryData({ children }: { children: ReactElement }) {
  const ready = useAppSelector(
    ({ checkout }) => checkout.cardMeta !== null && checkout.productId !== null,
  );
  return ready ? children : <Navigate to="/" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ProductScreen />} />
      <Route
        path="/checkout/summary"
        element={
          <RequireSummaryData>
            <SummaryScreen />
          </RequireSummaryData>
        }
      />
      <Route path="/checkout/result" element={<ResultScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
