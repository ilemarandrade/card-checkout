import { useEffect, useRef } from 'react';
import { useStore } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAppDispatch } from '@/app/store';
import type { RootState } from '@/app/store';
import { backToProduct } from '@/transaction';

const RESULT_PATH = '/checkout/result';
const FINAL_STATUSES = ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR'];

/**
 * Leaving the result with a final status, by any route (button, browser Back, URL), runs
 * `backToProduct` and lands on `/` replacing the entry. A pending payment is left alone
 * so polling can continue and resume after a refresh. It never runs on mount.
 */
export function useLeaveResultCleanup(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    const left = previous.current;
    previous.current = pathname;
    if (left !== RESULT_PATH || pathname === RESULT_PATH) return;
    if (!FINAL_STATUSES.includes(store.getState().transaction.status)) return;
    void dispatch(backToProduct());
    if (pathname !== '/') navigate('/', { replace: true });
  }, [pathname, dispatch, navigate, store]);
}
