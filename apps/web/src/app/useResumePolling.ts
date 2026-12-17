import { useEffect } from 'react';
import { useStore } from 'react-redux';

import { useAppDispatch } from '@/app/store';
import type { RootState } from '@/app/store';
import { pollTransaction } from '@/transaction';

/** After a refresh on the result step with a pending payment, picks the polling up again. */
export function useResumePolling(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  useEffect(() => {
    const { checkout, transaction } = store.getState();
    if (checkout.step === 'RESULT' && transaction.status === 'PENDING' && transaction.id !== null) {
      void dispatch(pollTransaction(transaction.id));
    }
  }, [dispatch, store]);
}
