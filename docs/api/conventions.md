# Convenciones de la API

Reglas que cumple **todo** endpoint de `apps/api` y que asume todo cliente en `apps/web`, aunque la issue no las mencione. Si una issue contradice este documento, gana este documento y la contradicción se reporta en la issue.

Decisiones del owner del 2026-12-16 (issue #87). Reemplazan a Problem Details (RFC 9457), que era una decisión revisable de la [spec](../superpowers/specs/2026-12-15-card-checkout-design.md) (§13).

## 1. Sobre de respuesta

Toda respuesta de la API, en éxito y en error (incluidos `/api/health`, las rutas inexistentes, el 429 y el 500), tiene `Content-Type: application/json` y este cuerpo, con las llaves **en este orden**:

```ts
interface ApiResponse<T> {
  status: number; // igual al código HTTP
  meta: {
    traceId: string; // UUID de la petición (ver §7)
    pagination?: Pagination; // solo en listas paginadas (ver §6)
  };
  code: string; // 'OK' en éxito ('CREATED' al crear); código de dominio en error (ver §2)
  message: string; // en español, para mostrar al usuario
  data: T | ApiErrorDetails | null; // éxito: T (objeto o arreglo, [] si está vacío); error: ApiErrorDetails o null
}

interface ApiErrorDetails {
  errors?: { field: string; message: string }[]; // en VALIDATION
  // otros detalles útiles según el código, p. ej. transactionId en PAYMENT_PROVIDER_UNAVAILABLE
}
```

- **Éxito:** `data` es el recurso, la lista o `[]`. `message` por defecto: "Solicitud ejecutada correctamente."; un endpoint puede reemplazarlo por uno propio (p. ej. al crear). En error, `message` es el del catálogo (§2), salvo que la issue fije otro y actualice la tabla.
- **Error:** `data` es `null`, salvo que haya detalles útiles para el cliente.
- El cliente decide con `status` y `code`. `message` es solo para mostrar: nunca se compara su texto.

Éxito:

```json
{
  "status": 200,
  "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" },
  "code": "OK",
  "message": "Solicitud ejecutada correctamente.",
  "data": { "productId": "0f8b6d4e-1a2b-4c3d-8e9f-000000000006", "available": 3 }
}
```

Lista paginada:

```json
{
  "status": 200,
  "meta": {
    "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21",
    "pagination": { "page": 1, "limit": 10, "total": 20, "totalPages": 2, "hasNext": true }
  },
  "code": "OK",
  "message": "Solicitud ejecutada correctamente.",
  "data": [
    {
      "id": "0f8b6d4e-1a2b-4c3d-8e9f-000000000001",
      "name": "Audífonos inalámbricos",
      "description": "Audífonos Bluetooth con cancelación de ruido.",
      "priceInCents": 18990000,
      "currency": "COP",
      "stock": 30,
      "imageUrl": "/images/products/audifonos-inalambricos.webp"
    }
  ]
}
```

Error de validación:

```json
{
  "status": 400,
  "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" },
  "code": "VALIDATION",
  "message": "La solicitud tiene datos inválidos.",
  "data": {
    "errors": [
      { "field": "page", "message": "page debe ser mayor o igual a 1" },
      { "field": "limit", "message": "limit debe estar entre 1 y 50" }
    ]
  }
}
```

Error sin detalles:

```json
{
  "status": 404,
  "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" },
  "code": "PRODUCT_NOT_FOUND",
  "message": "El producto no existe.",
  "data": null
}
```

## 2. Catálogo de códigos

Cada código nuevo se agrega aquí, en la misma issue que lo introduce. El mapa de la API (`statusFor`) y este catálogo deben coincidir.

| `code`                         | status | `message` (por defecto)                                          | Etapa            |
| ------------------------------ | ------ | ---------------------------------------------------------------- | ---------------- |
| `OK`                           | 200    | Solicitud ejecutada correctamente.                               | S1               |
| `CREATED`                      | 201    | (propio del endpoint)                                            | S3               |
| `VALIDATION`                   | 400    | La solicitud tiene datos inválidos.                              | S1               |
| `NOT_FOUND`                    | 404    | El recurso no existe.                                            | S1               |
| `PRODUCT_NOT_FOUND`            | 404    | El producto no existe.                                           | S1               |
| `RATE_LIMITED`                 | 429    | Demasiadas solicitudes. Intenta de nuevo en un momento.          | S1               |
| `INVALID_JSON`                 | 400    | El cuerpo de la solicitud no es JSON válido.                     | S1               |
| `PAYLOAD_TOO_LARGE`            | 413    | La solicitud es demasiado grande.                                | S1               |
| `UNSUPPORTED_MEDIA_TYPE`       | 415    | El formato de la solicitud no es compatible.                     | S1               |
| `HTTP_ERROR`                   | 4xx    | No pudimos procesar la solicitud.                                | S1               |
| `PROXY_NOT_CONFIGURED`         | 500    | El servicio no está disponible en este momento.                  | S1 (proxy de QA) |
| `UPSTREAM_UNAVAILABLE`         | 502    | El servicio no está disponible en este momento.                  | S1 (proxy de QA) |
| `INTERNAL`                     | 500    | Ocurrió un error inesperado.                                     | S1               |
| `OUT_OF_STOCK`                 | 409    | No hay stock suficiente para esta compra.                        | S3               |
| `IDEMPOTENCY_CONFLICT`         | 409    | Esta solicitud ya se envió con otros datos.                      | S3               |
| `IDEMPOTENCY_KEY_TAKEN`        | 409    | Esta solicitud ya se está procesando.                            | S3 (interno)     |
| `TRANSACTION_NOT_FOUND`        | 404    | La transacción no existe.                                        | S3               |
| `CUSTOMER_NOT_FOUND`           | 404    | El cliente no existe.                                            | S3               |
| `DELIVERY_NOT_FOUND`           | 404    | La entrega no existe.                                            | S3               |
| `INVALID_TRANSITION`           | 409    | La transacción ya no se puede modificar.                         | S3               |
| `PAYMENT_REJECTED`             | 422    | El proveedor de pagos rechazó la tarjeta o los términos.         | S2               |
| `PAYMENT_PROVIDER_UNAVAILABLE` | 502    | El proveedor de pagos no respondió. Estamos verificando tu pago. | S2               |

Los mensajes de S3 son propuestas: la issue que los implemente puede ajustarlos y actualiza esta tabla.

Casos sin código propio:

- Una ruta que existe pero con otro método (Nest responde 404) → `NOT_FOUND`.
- Cualquier otra `HttpException` de Nest con status 4xx sin fila en la tabla → ese status, `code: 'HTTP_ERROR'` y su mensaje por defecto.
- Todo lo que no sea una `HttpException`, o una con status 5xx → 500 `INTERNAL`.
- El proxy de QA (`apps/web/functions`) responde con este mismo sobre cuando el error es suyo (`PROXY_NOT_CONFIGURED`, `UPSTREAM_UNAVAILABLE`); las respuestas de la API las reenvía sin cambios.

## 3. Nombres

- **camelCase** en todo lo que responde o recibe la API: llaves del sobre, DTOs, query params y `field` de los errores (`priceInCents`, `traceId`, `totalPages`).
- Los `code` van en **MAYÚSCULAS_CON_GUIONES_BAJOS** (`PRODUCT_NOT_FOUND`).
- Los valores de enumeraciones, también en mayúsculas (`PENDING`, `VISA`).
- Headers propios con el prefijo `X-` y palabras con mayúscula inicial separadas por guiones (`X-Trace-Id`). `Idempotency-Key` es un nombre estándar y no lleva prefijo.

## 4. Idioma

- `message` y los mensajes de validación están **en español**, escritos para el usuario final y sin detalles internos.
- `class-validator` trae mensajes en inglés: **cada decorador lleva su `message` en español**. Una respuesta de validación con texto en inglés es un error.
- Código, identificadores, `code` y nombres de campos, en inglés.
- `field` en los errores de validación usa notación de puntos para campos anidados y el índice para arreglos (`customer.email`, `items.0.quantity`). Un parámetro de ruta o de query usa su nombre (`id`, `limit`).

## 5. Valores

- **Montos:** centavos COP, enteros (`priceInCents: 18990000` = $ 189.900). Nunca decimales ni strings.
- **Fechas:** ISO 8601 en UTC con milisegundos (`"2026-12-16T20:15:00.000Z"`). La web convierte a la hora de Colombia al mostrar.
- **Campos sin valor:** presentes con `null` en los DTOs (`"providerTransactionId": null`). Nunca se omiten ni se mandan como `""`. En `meta`, en cambio, las llaves que no aplican se omiten (`pagination`).
- **Listas vacías:** `[]`, nunca `null`.
- **Ids:** UUID en string. Un id con formato inválido responde 400 `VALIDATION` antes de llegar a la base de datos.

## 6. Paginación

- Query params: `page` (entero ≥ 1, por defecto 1) y `limit` (entero entre 1 y 50, por defecto 10). Fuera de rango → 400 `VALIDATION`.
- Respuesta: `data` con la página y `meta.pagination = { page, limit, total, totalPages, hasNext }`.
- Una página más allá del final responde 200 con `data: []` y `hasNext: false`.
- El orden es estable (un criterio más el `id` como desempate), para que las páginas no repitan ni salten elementos.

## 7. Trazabilidad (`traceId`)

- Si la petición trae `X-Trace-Id` con un UUID válido, se respeta. Si no, la API genera uno con `crypto.randomUUID()`.
- Va en el header `X-Trace-Id` de la respuesta (expuesto por CORS), en `meta.traceId` y en **cada línea de log** de esa petición.
- Se guarda en un contexto por petición (`AsyncLocalStorage` de Node, sin dependencias), así cualquier log dentro de la petición, también los del adaptador del proveedor, lo incluye sin pasarlo a mano.
- Trabajos sin petición HTTP (el reconciliador programado de S4): cada ejecución abre su propio contexto con `traceId = crypto.randomUUID()` y agrega `job` (nombre del trabajo) a sus logs, en lugar de `method`, `path` y `status`.
- La web envía un `X-Trace-Id` propio en cada petición (interceptor de la instancia de axios, decisión del owner en #81), así un error del navegador se busca en los logs con el mismo id.

## 8. Logs

- Logger de Nest (sin dependencias nuevas) con un formato **JSON de una línea** por evento.
- Una línea por petición al terminar, con:

  ```json
  {
    "level": "info",
    "time": "2026-12-16T20:15:00.123Z",
    "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21",
    "method": "GET",
    "path": "/api/products",
    "status": 200,
    "durationMs": 12,
    "message": "request completed"
  }
  ```

- Nivel según el status: `info` (2xx y 3xx), `warn` (4xx), `error` (5xx). Un 500 agrega `error` (nombre y mensaje) y `stack`, **solo en el log**.
- **Nunca** se registran: cuerpos de petición o respuesta, query strings con datos personales, emails, teléfonos, direcciones, tokens, llaves, secretos, ni datos de tarjeta. El `path` va sin query string.
- Los mensajes de log van en inglés (son para operación, no para el usuario).
- Logs fuera de la línea por petición (adaptadores, trabajos): `level`, `time`, `traceId`, `message` y campos propios en camelCase (por ejemplo `job`, `providerStatus`, `durationMs`), con las mismas prohibiciones.

## 9. Seguridad HTTP

- `helmet()` con sus valores por defecto.
- CORS cerrado a `CORS_ORIGIN` (el dominio de la web), con `allowedHeaders: ['Content-Type', 'Accept', 'X-Trace-Id', 'Idempotency-Key']` y `exposedHeaders: ['X-Trace-Id', 'Retry-After']`.
- Límite global de 60 peticiones por minuto por IP (`@nestjs/throttler`); los endpoints que escriben pueden bajarlo (`POST /transactions`: 10 por minuto). Envía `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` y, en 429, `Retry-After`.
- `trust proxy` con `TRUST_PROXY_HOPS` saltos (1 por defecto; 2 detrás de CloudFront y el ALB), para que el límite use la IP real del cliente.
- `ValidationPipe` global con `whitelist`, `forbidNonWhitelisted` y `transform`: un campo no declarado en el DTO responde 400.
- Nunca stack traces, mensajes de excepciones ni nombres de tablas en las respuestas.

## 10. Swagger

- Cada operación declara **todas** sus respuestas con el sobre y un ejemplo con nombre por caso, incluidos 400, 404, 429 y 500 cuando apliquen.
- `operationId` estable con el formato `<Tag>_<acción>` (`Products_list`, `Stock_get`).
- Documenta los headers `X-Trace-Id`, `X-RateLimit-*`, `Retry-After` e `Idempotency-Key` donde aplican.
