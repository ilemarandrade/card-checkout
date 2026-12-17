import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import { createAppStore, type RootState } from '@/app/store';

export function renderWithProviders(
  ui: ReactElement,
  options: { preloadedState?: Partial<RootState>; route?: string } = {},
) {
  const { preloadedState, route = '/' } = options;
  const store = createAppStore(preloadedState);
  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </Provider>,
    ),
  };
}
