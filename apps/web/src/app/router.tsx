import { Navigate, Route, Routes } from 'react-router-dom';

import { ProductScreen } from '@/catalog/screens/ProductScreen';
import { SummaryScreen } from '@/checkout/screens/SummaryScreen';
import { ResultScreen } from '@/transaction/screens/ResultScreen';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ProductScreen />} />
      <Route path="/checkout/summary" element={<SummaryScreen />} />
      <Route path="/checkout/result" element={<ResultScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
