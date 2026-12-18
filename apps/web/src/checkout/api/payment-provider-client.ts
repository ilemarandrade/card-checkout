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
    /** First validation message sent by the provider, when it sent one. */
    readonly detail?: string,
  ) {
    super(message);
    this.name = 'TokenizationError';
  }
}

const FAILURE = 'No pudimos validar la tarjeta. Revisa los datos e inténtalo de nuevo.';

interface TokenResponse {
  data?: { id?: unknown; brand?: unknown; last_four?: unknown };
}

/** First text of `error.messages`, ignoring the field names: `{ card_holder: ['...'] }` gives `'...'`. */
function firstProviderMessage(body: unknown): string | undefined {
  const messages = (body as { error?: { messages?: unknown } } | null)?.error?.messages;
  if (typeof messages !== 'object' || messages === null) return undefined;
  for (const list of Object.values(messages)) {
    const first: unknown = Array.isArray(list) ? list[0] : undefined;
    // A message that echoes a card number must never reach the store or the screen.
    if (typeof first === 'string' && first.trim() !== '' && !/\d{12,}/.test(first)) return first;
  }
  return undefined;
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
  if (response.status !== 201) {
    const detail = await response
      .json()
      .then(firstProviderMessage)
      .catch(() => undefined);
    throw new TokenizationError(FAILURE, response.status, detail);
  }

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
