import { env } from '@/shared/lib/env';

export interface TokenizeCardInput {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  cardHolder: string;
}

export interface TokenizedCard {
  token: string;
  brand: string;
  last4: string;
}

/** Never carries the card number or CVC. */
export class TokenizationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'TokenizationError';
  }
}

const FAILURE = 'No pudimos validar la tarjeta. Revisa los datos e inténtalo de nuevo.';

interface TokenResponse {
  data?: { id?: unknown; brand?: unknown; last_four?: unknown };
}

/** Tokenizes straight against the payment provider, never through our API client. */
export async function tokenizeCard(input: TokenizeCardInput): Promise<TokenizedCard> {
  let response: Response;
  try {
    response = await fetch(`${env.paymentProviderUrl}/tokens/cards`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.paymentProviderPublicKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        number: input.number,
        cvc: input.cvc,
        exp_month: input.expMonth,
        exp_year: input.expYear,
        card_holder: input.cardHolder,
      }),
    });
  } catch {
    throw new TokenizationError(FAILURE, 0);
  }
  if (response.status !== 201) throw new TokenizationError(FAILURE, response.status);

  let body: TokenResponse;
  try {
    body = (await response.json()) as TokenResponse;
  } catch {
    throw new TokenizationError(FAILURE, response.status);
  }
  const { id, brand, last_four: last4 } = body.data ?? {};
  if (typeof id !== 'string' || typeof brand !== 'string' || typeof last4 !== 'string') {
    throw new TokenizationError(FAILURE, response.status);
  }
  return { token: id, brand, last4 };
}
