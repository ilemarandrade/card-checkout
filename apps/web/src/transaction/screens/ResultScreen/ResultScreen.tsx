import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '@/app/store/hooks';
import { TransactionResult } from '@/transaction/components/TransactionResult';
import {
  backToProduct,
  chooseAnotherCard,
  pollTransaction,
  selectTransaction,
} from '@/transaction/store/transaction.slice';

/**
 * Container of the result: keeps the status fresh while the payment is `PENDING` and routes
 * the two ways out. Both land on `/` replacing the entry, so "back" never returns here.
 */
export function ResultScreen() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { id, status, reference, totalInCents, createdAt, polling, pollingTimedOut } =
    useAppSelector(selectTransaction);

  // `submitPayment` does not poll and a mount does not know whether a loop is running:
  // start one when the payment is pending, none is active and it has not given up yet.
  useEffect(() => {
    if (id !== null && status === 'PENDING' && !polling && !pollingTimedOut) {
      void dispatch(pollTransaction(id));
    }
  }, [dispatch, id, status, polling, pollingTimedOut]);

  if (status === 'IDLE') return null;

  return (
    <TransactionResult
      status={status}
      pollingTimedOut={pollingTimedOut}
      reference={reference ?? '—'}
      totalInCents={totalInCents ?? 0}
      createdAt={createdAt ?? new Date().toISOString()}
      onBack={() => {
        void dispatch(backToProduct());
        void navigate('/', { replace: true });
      }}
      onUseAnotherCard={() => {
        // The card stays in the checkout and the step goes back to the form: `/` reopens the modal.
        dispatch(chooseAnotherCard());
        void navigate('/', { replace: true });
      }}
    />
  );
}
