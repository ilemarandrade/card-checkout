import { ApiErrorDetails } from '../response/api-response';

export interface ErrorExample {
  code: string;
  message: string;
  data?: ApiErrorDetails;
}

/** Named error examples shared by every operation; feature issues add their own. */
export const commonErrorExamples = {
  rateLimited: {
    code: 'RATE_LIMITED',
    message: 'Demasiadas solicitudes. Intenta de nuevo en un momento.',
  },
  internalError: { code: 'INTERNAL', message: 'Ocurrió un error inesperado.' },
  routeNotFound: { code: 'NOT_FOUND', message: 'El recurso no existe.' },
} satisfies Record<string, ErrorExample>;

export const EXAMPLE_TRACE_ID = '6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21';

const seedProduct = {
  id: '0f8b6d4e-1a2b-4c3d-8e9f-000000000001',
  name: 'Audífonos inalámbricos',
  description: 'Audífonos Bluetooth con cancelación de ruido y estuche de carga.',
  priceInCents: 18990000,
  currency: 'COP',
  stock: 30,
  imageUrl: '/images/products/audifonos-inalambricos.webp',
};

/** Data examples for the catalog endpoints (values from the seed). */
export const productExamples = {
  product: seedProduct,
  productsPage: [
    seedProduct,
    {
      id: '0f8b6d4e-1a2b-4c3d-8e9f-000000000003',
      name: 'Cámara instantánea',
      description: 'Cámara compacta que imprime tus fotos al instante en papel fotográfico.',
      priceInCents: 32990000,
      currency: 'COP',
      stock: 20,
      imageUrl: '/images/products/camara-instantanea.webp',
    },
  ],
  emptyPage: [] as unknown[],
  productStock: { productId: seedProduct.id, available: 30 },
};

export const productErrorExamples = {
  invalidId: {
    code: 'VALIDATION',
    message: 'La solicitud tiene datos inválidos.',
    data: { errors: [{ field: 'id', message: 'id debe ser un UUID' }] },
  },
  invalidPagination: {
    code: 'VALIDATION',
    message: 'La solicitud tiene datos inválidos.',
    data: { errors: [{ field: 'limit', message: 'limit debe estar entre 1 y 50' }] },
  },
  productNotFound: { code: 'PRODUCT_NOT_FOUND', message: 'El producto no existe.' },
} satisfies Record<string, ErrorExample>;

/** Examples for the checkout config endpoint (neutral sample links). */
export const checkoutExamples = {
  checkoutConfig: {
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    currency: 'COP',
    acceptance: {
      acceptanceToken: 'eyJhbGciOiJIUzI1NiJ9.acceptance-example',
      acceptancePermalink: 'https://example.com/terminos.pdf',
      personalDataAuthToken: 'eyJhbGciOiJIUzI1NiJ9.personal-data-example',
      personalDataPermalink: 'https://example.com/datos-personales.pdf',
    },
  },
  /** The provider timed out or answered with a server error. */
  providerUnavailable: {
    code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    message: 'El proveedor de pagos no respondió. Estamos verificando tu pago.',
  },
  /** The provider rejected our keys or URL (misconfiguration). The client sees the same response as an outage; only the cause differs, and it stays in the logs. */
  providerConfig: {
    code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    message: 'El proveedor de pagos no respondió. Estamos verificando tu pago.',
  },
} satisfies Record<string, unknown>;

const transactionView = {
  id: '5b0f7d2a-6c1e-4f3b-9a8d-2e4c6a8b0d1f',
  reference: 'CC-5b0f7d2a-6c1e-4f3b-9a8d-2e4c6a8b0d1f',
  status: 'PENDING',
  productId: seedProduct.id,
  quantity: 1,
  installments: 1,
  amounts: {
    productInCents: 18990000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    totalInCents: 20290000,
  },
  cardBrand: 'VISA',
  cardLast4: '4242',
  customerId: '7c1d9e3f-8a2b-4c5d-9e6f-1a3b5c7d9e0f',
  deliveryId: '2d4f6a8c-0e1b-4d3f-8a5c-7e9b1d3f5a7c',
  createdAt: '2026-12-17T10:00:00.000Z',
};

/** Data examples for `POST /transactions`. */
export const transactionExamples = {
  created: transactionView,
  replayed: transactionView,
  pending: transactionView,
  approved: { ...transactionView, status: 'APPROVED' },
};

const VALIDATION_MESSAGE = 'La solicitud tiene datos inválidos.';

export const transactionErrorExamples = {
  invalidEmail: {
    code: 'VALIDATION',
    message: VALIDATION_MESSAGE,
    data: {
      errors: [
        {
          field: 'customer.email',
          message: 'customer.email debe ser un correo electrónico válido',
        },
      ],
    },
  },
  invalidQuantity: {
    code: 'VALIDATION',
    message: VALIDATION_MESSAGE,
    data: { errors: [{ field: 'quantity', message: 'quantity debe estar entre 1 y 5' }] },
  },
  forbiddenField: {
    code: 'VALIDATION',
    message: VALIDATION_MESSAGE,
    data: { errors: [{ field: 'cardNumber', message: 'cardNumber no está permitido' }] },
  },
  invalidIdempotencyKey: {
    code: 'VALIDATION',
    message: VALIDATION_MESSAGE,
    data: {
      errors: [
        {
          field: 'Idempotency-Key',
          message: 'Idempotency-Key es obligatorio y debe ser un UUID v4',
        },
      ],
    },
  },
  productNotFound: { code: 'PRODUCT_NOT_FOUND', message: 'El producto no existe.' },
  invalidId: {
    code: 'VALIDATION',
    message: VALIDATION_MESSAGE,
    data: { errors: [{ field: 'id', message: 'id debe ser un UUID' }] },
  },
  transactionNotFound: {
    code: 'TRANSACTION_NOT_FOUND',
    message: 'La transacción no existe.',
    data: { transactionId: transactionView.id },
  },
  outOfStock: {
    code: 'OUT_OF_STOCK',
    message: 'No hay stock suficiente para esta compra.',
    data: { available: 1 },
  },
  idempotencyConflict: {
    code: 'IDEMPOTENCY_CONFLICT',
    message: 'Esta solicitud ya se envió con otros datos.',
  },
  paymentRejected: {
    code: 'PAYMENT_REJECTED',
    message: 'El proveedor de pagos rechazó la tarjeta o los términos.',
    data: { transactionId: transactionView.id },
  },
  providerUnavailable: {
    code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    message: 'El proveedor de pagos no respondió. Estamos verificando tu pago.',
    data: { transactionId: transactionView.id },
  },
  providerMisconfigured: {
    code: 'PAYMENT_PROVIDER_UNAVAILABLE',
    message: 'El proveedor de pagos no respondió. Estamos verificando tu pago.',
    data: { transactionId: transactionView.id },
  },
} satisfies Record<string, ErrorExample>;

/** Data examples for `GET /customers/:id` (email masked, phone reduced to its last 4 digits). */
export const customerExamples = {
  customer: {
    id: transactionView.customerId,
    fullName: 'Ana Pérez',
    email: 'a**@mail.com',
    phoneLast4: '4567',
  },
};

export const customerErrorExamples = {
  invalidId: transactionErrorExamples.invalidId,
  customerNotFound: { code: 'CUSTOMER_NOT_FOUND', message: 'El cliente no existe.' },
} satisfies Record<string, ErrorExample>;

/** Data examples for `GET /deliveries/:id`. */
export const deliveryExamples = {
  delivery: {
    id: transactionView.deliveryId,
    transactionId: transactionView.id,
    addressLine: 'Calle 1 # 2-3',
    city: 'Bogotá',
    region: 'Cundinamarca',
    status: 'PENDING',
  },
};

export const deliveryErrorExamples = {
  invalidId: transactionErrorExamples.invalidId,
  deliveryNotFound: { code: 'DELIVERY_NOT_FOUND', message: 'La entrega no existe.' },
} satisfies Record<string, ErrorExample>;
