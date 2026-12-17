import { createHash } from 'node:crypto';

import { integritySignature } from './integrity-signature';

describe('integritySignature', () => {
  it('is the sha256 hex of reference, amount, currency and secret concatenated', () => {
    expect(integritySignature('ref-1', 11300000, 'COP', 'secret')).toBe(
      createHash('sha256').update('ref-111300000COPsecret').digest('hex'),
    );
  });
});
