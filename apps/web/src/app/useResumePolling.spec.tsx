import { waitFor } from '@testing-library/react';

import { App } from '@/App';
import type { RootState } from '@/app/store';

import { envelope } from '../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../test/fake-adapter';
import { renderWithProviders } from '../../test/render-with-providers';
import { readyState, transactionDto } from '../../test/transaction-fixtures';

const handler = jest.fn();

function persisted(step: 'RESULT' | 'SUMMARY', status: 'PENDING' | 'APPROVED'): Partial<RootState> {
  const base = readyState();
  return {
    ...base,
    checkout: { ...base.checkout, step },
    transaction: {
      id: 'tx-1',
      status,
      reference: 'REF-1',
      error: null,
      submitting: false,
      totalInCents: null,
      createdAt: null,
      polling: false,
      pollingTimedOut: false,
    },
  };
}

const requested = () =>
  handler.mock.calls.map(([config]) => config.url).filter((url) => url.startsWith('/transactions'));

describe('useResumePolling', () => {
  useFakeAdapter(handler);

  beforeEach(() => {
    handler.mockReset();
    handler.mockImplementation((config) =>
      respond(config, 200, envelope({ ...transactionDto, status: 'APPROVED' })),
    );
  });

  it('polls on mount with RESULT and PENDING', async () => {
    const { store } = renderWithProviders(<App />, {
      route: '/checkout/result',
      preloadedState: persisted('RESULT', 'PENDING'),
    });
    await waitFor(() => expect(requested()).toEqual(['/transactions/tx-1']));
    await waitFor(() => expect(store.getState().transaction.status).toBe('APPROVED'));
  });

  it('does not poll when the result is already final', () => {
    renderWithProviders(<App />, {
      route: '/checkout/result',
      preloadedState: persisted('RESULT', 'APPROVED'),
    });
    expect(requested()).toEqual([]);
  });

  it('does not poll outside the RESULT step', () => {
    renderWithProviders(<App />, {
      route: '/checkout/summary',
      preloadedState: persisted('SUMMARY', 'PENDING'),
    });
    expect(requested()).toEqual([]);
  });
});
