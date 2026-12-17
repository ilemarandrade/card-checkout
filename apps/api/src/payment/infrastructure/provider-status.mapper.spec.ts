import { mapProviderStatus } from './provider-status.mapper';

describe('mapProviderStatus', () => {
  it.each(['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'])('keeps %s', (status) => {
    expect(mapProviderStatus(status)).toBe(status);
  });

  it.each(['WHATEVER', '', undefined, null, 5])('maps unknown %p to ERROR', (status) => {
    expect(mapProviderStatus(status)).toBe('ERROR');
  });
});
