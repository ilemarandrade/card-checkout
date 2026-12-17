import { getCheckoutConfig } from './checkout-api';
import { envelope } from '../../../test/api-fixtures';
import { checkoutConfig as config } from '../../../test/checkout-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';

const handler = jest.fn();

describe('getCheckoutConfig', () => {
  useFakeAdapter(handler);

  it('reads the config from GET /checkout/config', async () => {
    handler.mockImplementation((c) => respond(c, 200, envelope(config)));
    expect(await getCheckoutConfig()).toEqual(config);
    expect(handler.mock.calls[0][0].url).toBe('/checkout/config');
  });
});
