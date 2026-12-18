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

/** Card field of our form a provider validation error points at. */
export type CardField = 'number' | 'holder' | 'expiry' | 'cvc';

export interface ProviderIssue {
  field: CardField;
  message: string;
}

/** Never carries the card number or CVC. */
export class TokenizationError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The provider validation error to show, already tied to one of our fields. */
    readonly issue?: ProviderIssue,
  ) {
    super(message);
    this.name = 'TokenizationError';
  }
}

const FAILURE = 'No pudimos validar la tarjeta. Revisa los datos e inténtalo de nuevo.';

interface TokenResponse {
  data?: { id?: unknown; brand?: unknown; last_four?: unknown };
}

const FIELD_BY_KEY: Partial<Record<string, CardField>> = {
  number: 'number',
  card_holder: 'holder',
  exp_month: 'expiry',
  exp_year: 'expiry',
  cvc: 'cvc',
};

/** Top-to-bottom order on screen, so the issue we show does not depend on the provider's key order. */
const SCREEN_ORDER: CardField[] = ['number', 'holder', 'expiry', 'cvc'];

/** The provider answers pattern failures with its own schema wording; we show our copy instead. */
const PATTERN_MESSAGE: Record<CardField, string> = {
  number: 'Revisa el número de la tarjeta.',
  holder: 'Revisa el nombre de la tarjeta.',
  expiry: 'Revisa la fecha de vencimiento.',
  cvc: 'El CVC tiene 3 o 4 dígitos.',
};

function translate(field: CardField, text: string): string {
  if (/patron/i.test(text)) return PATTERN_MESSAGE[field];
  if (/propiedad requerida/i.test(text)) return 'Campo obligatorio';
  return text;
}

/**
 * First validation error in screen order from `error.messages`
 * (`{ card_holder: ['...'] }` points at `holder`). Keys we do not know are ignored.
 */
function firstProviderIssue(body: unknown): ProviderIssue | undefined {
  const messages = (body as { error?: { messages?: unknown } } | null)?.error?.messages;
  if (typeof messages !== 'object' || messages === null) return undefined;
  const found = new Map<CardField, string>();
  for (const [key, list] of Object.entries(messages)) {
    const field = FIELD_BY_KEY[key];
    const first: unknown = Array.isArray(list) ? list[0] : undefined;
    if (!field || found.has(field) || typeof first !== 'string' || first.trim() === '') continue;
    // A message that echoes a card number must never reach the store or the screen.
    if (/\d{12,}/.test(first)) continue;
    found.set(field, translate(field, first));
  }
  for (const field of SCREEN_ORDER) {
    const message = found.get(field);
    if (message) return { field, message };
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
    const issue = await response
      .json()
      .then(firstProviderIssue)
      .catch(() => undefined);
    throw new TokenizationError(FAILURE, response.status, issue);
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
