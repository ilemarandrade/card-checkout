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
