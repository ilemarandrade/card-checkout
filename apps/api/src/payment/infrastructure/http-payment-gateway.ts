import { Logger } from '@nestjs/common';

import { integritySignature } from './integrity-signature';
import { mapProviderStatus } from './provider-status.mapper';
import {
  type DomainError,
  paymentProviderUnavailable,
  paymentRejected,
} from '../../shared/domain/domain-error';
import { err, ok, type Result } from '../../shared/domain/result';
import type { AppConfig } from '../../shared/infrastructure/config/env';
import {
  type Acceptance,
  type CardPaymentInput,
  type PaymentGateway,
  type ProviderPayment,
} from '../domain/payment-gateway';

type ProviderConfig = AppConfig['paymentProvider'];
type Json = Record<string, unknown>;

interface CallOptions {
  operation: string;
  method: 'GET' | 'POST';
  path: string;
  auth: 'none' | 'private';
  body?: Json;
  /** Only createCardPayment maps a 4xx to PAYMENT_REJECTED. */
  rejectsOn4xx?: boolean;
  /** Extra values to scrub from anything copied out of the provider body. */
  secrets?: string[];
}

const CONFIG_STATUSES = new Set([401, 403, 404]);
const SENSITIVE_KEY = /token|key|secret|signature|authorization/i;
const REDACTED = '[redacted]';

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function scrub(value: unknown, secrets: string[]): unknown {
  if (typeof value === 'string') {
    return secrets.reduce(
      (text, secret) => (secret === '' ? text : text.split(secret).join(REDACTED)),
      value,
    );
  }
  if (Array.isArray(value)) return value.map((item) => scrub(item, secrets));
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !SENSITIVE_KEY.test(key))
        .map(([key, item]) => [key, scrub(item, secrets)]),
    );
  }
  return value;
}

export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(private readonly config: ProviderConfig) {}

  async getAcceptance(): Promise<Result<Acceptance, DomainError>> {
    const response = await this.call({
      operation: 'getAcceptance',
      method: 'GET',
      path: `/merchants/${encodeURIComponent(this.config.publicKey)}`,
      auth: 'none',
    });
    if (!response.ok) return response;
    const data = this.dataOf(response.value);
    const acceptance = isRecord(data?.presigned_acceptance) ? data.presigned_acceptance : null;
    const personal = isRecord(data?.presigned_personal_data_auth)
      ? data.presigned_personal_data_auth
      : null;
    if (
      typeof acceptance?.acceptance_token !== 'string' ||
      typeof acceptance.permalink !== 'string' ||
      typeof personal?.acceptance_token !== 'string' ||
      typeof personal.permalink !== 'string'
    ) {
      return this.malformed('getAcceptance');
    }
    return ok({
      acceptanceToken: acceptance.acceptance_token,
      acceptancePermalink: acceptance.permalink,
      personalDataAuthToken: personal.acceptance_token,
      personalDataPermalink: personal.permalink,
    });
  }

  /** Never retried: a second POST with the same reference could charge twice. */
  async createCardPayment(input: CardPaymentInput): Promise<Result<ProviderPayment, DomainError>> {
    const response = await this.call({
      operation: 'createCardPayment',
      method: 'POST',
      path: '/transactions',
      auth: 'private',
      rejectsOn4xx: true,
      secrets: [input.cardToken, input.acceptanceToken, input.personalDataAuthToken],
      body: {
        amount_in_cents: input.amountInCents,
        currency: input.currency,
        signature: integritySignature(
          input.reference,
          input.amountInCents,
          input.currency,
          this.config.integritySecret,
        ),
        customer_email: input.customerEmail,
        reference: input.reference,
        acceptance_token: input.acceptanceToken,
        accept_personal_auth: input.personalDataAuthToken,
        payment_method: { type: 'CARD', token: input.cardToken, installments: input.installments },
      },
    });
    if (!response.ok) return response;
    return this.toPayment('createCardPayment', this.dataOf(response.value));
  }

  async getPayment(providerId: string): Promise<Result<ProviderPayment, DomainError>> {
    const response = await this.call({
      operation: 'getPayment',
      method: 'GET',
      path: `/transactions/${encodeURIComponent(providerId)}`,
      auth: 'private',
    });
    if (!response.ok) return response;
    return this.toPayment('getPayment', this.dataOf(response.value));
  }

  async findPaymentByReference(
    reference: string,
  ): Promise<Result<ProviderPayment | null, DomainError>> {
    const response = await this.call({
      operation: 'findPaymentByReference',
      method: 'GET',
      path: `/transactions?reference=${encodeURIComponent(reference)}`,
      auth: 'private',
    });
    if (!response.ok) return response;
    const list = isRecord(response.value) ? response.value.data : undefined;
    if (!Array.isArray(list)) return this.malformed('findPaymentByReference');
    if (list.length === 0) return ok(null);
    const first: unknown = list[0];
    return this.toPayment('findPaymentByReference', isRecord(first) ? first : undefined);
  }

  private dataOf(body: unknown): Json | undefined {
    return isRecord(body) && isRecord(body.data) ? body.data : undefined;
  }

  private toPayment(
    operation: string,
    data: Json | undefined,
  ): Result<ProviderPayment, DomainError> {
    if (typeof data?.id !== 'string' || data.id === '') return this.malformed(operation);
    return ok({ providerTransactionId: data.id, status: mapProviderStatus(data.status) });
  }

  private malformed(operation: string): Result<never, DomainError> {
    this.logger.warn({ message: 'payment provider returned an unexpected payload', operation });
    return err(paymentProviderUnavailable());
  }

  private async call(options: CallOptions): Promise<Result<unknown, DomainError>> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.auth === 'private') headers.Authorization = `Bearer ${this.config.privateKey}`;
    if (options.body) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(`${this.config.apiUrl}${options.path}`, {
        method: options.method,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        redirect: 'manual',
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : 'UnknownError';
      this.logger.warn({
        message: 'payment provider call failed',
        operation: options.operation,
        errorName: name,
      });
      return err(paymentProviderUnavailable());
    }

    const body = await this.readJson(response);
    const status = response.status;

    if (status >= 200 && status < 300) {
      if (body === undefined) return this.malformed(options.operation);
      return ok(body);
    }
    if (CONFIG_STATUSES.has(status)) {
      this.logger.error({
        message: 'payment provider rejected our credentials or URL',
        operation: options.operation,
        providerStatus: status,
      });
      return err(paymentProviderUnavailable({ reason: 'PROVIDER_CONFIG' }));
    }
    if (options.rejectsOn4xx && status >= 400 && status < 500 && status !== 429) {
      return err(paymentRejected(this.providerErrorDetails(body, options.secrets ?? [])));
    }
    this.logger.warn({
      message: 'payment provider unavailable',
      operation: options.operation,
      providerStatus: status,
    });
    return err(paymentProviderUnavailable());
  }

  private async readJson(response: Response): Promise<unknown> {
    try {
      return JSON.parse(await response.text()) as unknown;
    } catch {
      return undefined;
    }
  }

  private providerErrorDetails(body: unknown, extra: string[]): Json | undefined {
    const providerError = isRecord(body) ? body.error : undefined;
    if (providerError === undefined) return undefined;
    const secrets = [
      this.config.privateKey,
      this.config.publicKey,
      this.config.integritySecret,
      ...extra,
    ].filter((secret) => secret !== '');
    return { providerError: scrub(providerError, secrets) };
  }
}
