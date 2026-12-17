import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { useAppDispatch, useAppSelector } from './hooks';
import { createAppStore } from './store';

describe('typed hooks', () => {
  it('read and dispatch against the store', () => {
    const store = createAppStore();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
    const { result } = renderHook(
      () => ({ status: useAppSelector((s) => s.catalog.status), dispatch: useAppDispatch() }),
      { wrapper },
    );
    expect(result.current.status).toBe('idle');
    act(() => {
      result.current.dispatch({ type: 'noop' });
    });
    expect(result.current.status).toBe('idle');
  });
});
