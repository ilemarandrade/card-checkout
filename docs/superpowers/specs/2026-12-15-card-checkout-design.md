# Diseño: Card Checkout (prueba técnica Full Stack)

> Estado: aprobado · Fecha: 2026-12-15 · Alineado con lo construido y decidido hasta S1 el 2026-12-17 (#114) · Entrega límite: viernes 2026-12-18, 10:00 (meta interna: jueves 2026-12-17, 20:00)
>
> Lo construido en S0 y S1 manda sobre este texto: si algo no coincide, se corrige aquí en una issue.
>
> Regla absoluta del repositorio: el nombre de la empresa evaluadora **no aparece en ningún archivo, rama, commit, issue ni PR**. En todo el repo se habla del **"proveedor de pagos"** (`payment provider`). Las URLs y llaves del proveedor viven solo en variables de entorno y en AWS Secrets Manager.

---

## 1. Propósito y porqué

Construir una SPA móvil y una API que permitan comprar un producto con tarjeta de crédito a través de la API sandbox de un proveedor de pagos. El flujo tiene 5 pantallas: producto → tarjeta y entrega → resumen → resultado → producto con el stock actualizado.

El objetivo real es **pasar la prueba con margen** (mínimo 100 puntos; la rúbrica base suma exactamente 100) y **mostrar el proceso de ingeniería**: arquitectura hexagonal, ROP, SOLID, diseño atómico, pruebas, historial de git limpio y uso disciplinado de agentes de IA.

### Rúbrica (guía de prioridades)

| Ítem                                    | Pts | Cómo lo cubrimos                                                          |
| --------------------------------------- | --- | ------------------------------------------------------------------------- |
| README completo                         | 5   | Secciones obligatorias (§9.4), revisadas por `rubric-check`               |
| Imágenes rápidas, sin desbordes de UI   | 5   | WebP, `width/height`, `srcset`, lazy loading; layout probado a 320–375 px |
| Flujo completo de pago con tarjeta      | 20  | 5 pantallas, recuperación tras refresh                                    |
| API funcionando                         | 20  | Endpoints de §5.5, Swagger público                                        |
| Cobertura > 80 % (Jest, front y back)   | 30  | Umbral de Jest en 85 % para tener margen                                  |
| Desplegado en la nube                   | 20  | AWS (§7)                                                                  |
| Bono: OWASP, HTTPS, headers             | 5   | CloudFront con política de headers, Helmet, throttling                    |
| Bono: responsive y multinavegador       | 5   | Mobile-first, prueba manual en Chrome, Safari y Firefox                   |
| Bono: CSS                               | 10  | Tailwind v4 con tema propio (solo nuestros tokens), flexbox y grid        |
| Bono: clean code                        | 10  | ESLint, Prettier, SOLID, reglas de CLAUDE.md                              |
| Bono: hexagonal (puertos y adaptadores) | 10  | §5.1                                                                      |
| Bono: ROP                               | 10  | `Result<T, E>` en todos los casos de uso                                  |

## 2. Metas, no-metas y anti-metas

**Metas**

- Los 6 ítems base completos y verificables con `rubric-check`.
- Todos los bonos, priorizando los baratos: hexagonal, ROP, headers, CSS y clean code.
- Historial que muestre avance incremental: issue → rama → PR → merge.

**No-metas**

- Endpoint para crear productos (el enunciado lo excluye; se siembran).
- Autenticación o cuentas de usuario.
- Carrito con varios productos distintos (una compra = un producto, con cantidad).
- Pruebas end-to-end con Cypress: **solo si sobra tiempo el jueves** (§12).
- i18n.

**Anti-metas** (fallaría aunque "funcione")

- El nombre de la empresa en cualquier parte del repo o de su historial.
- Secretos del proveedor commiteados (incluido el PDF del enunciado).
- Número de tarjeta o CVC llegando al backend, o guardados en `localStorage`.
- Vender más unidades de las que hay en stock (condición de carrera).
- Cobertura bajo 80 % en la entrega.
- Commits gigantes que parezcan un volcado de código (el enunciado anula la prueba por falta de progreso visible).

## 3. Restricciones del enunciado

- Frontend: SPA en **React** (Vue es la alternativa; elegimos React). **Redux obligatorio**, siguiendo Flux.
- Backend: **Nest.js con TypeScript**. La lógica de negocio fuera de los controladores. Hexagonal y ROP recomendados.
- Pruebas unitarias con **Jest**, más de 80 % de cobertura en front y back, con resultados en el README.
- Base de datos sembrada con productos de prueba.
- Despliegue en la nube (se recomienda AWS).
- Repositorio **público** en GitHub, con nombre neutral.
- Solo el entorno **sandbox** del proveedor.
- Mínimo de pantalla de referencia: iPhone SE (375×667 px CSS).

## 4. Enfoques considerados (despliegue y datos)

|                 | Enfoque                                                                     | A favor                                                                      | En contra                                                      |
| --------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A               | Serverless: Lambda + API Gateway + DynamoDB                                 | HTTPS gratis, free tier, stock atómico con condicionales                     | Modelado estilo Dynamo, arranques en frío                      |
| **B (elegido)** | **Contenedor en ECS Fargate + RDS PostgreSQL**, frontend en S3 + CloudFront | SQL relacional natural para clientes, transacciones y entregas; ORM conocido | Más infraestructura (VPC, ALB, RDS); costo fuera del free tier |
| C               | Un servidor con Docker Compose (EC2 o Lightsail)                            | Lo más rápido de montar                                                      | HTTPS requiere dominio; impresión más débil en "nube"          |

**Decisión del usuario: B**, por dominio de PostgreSQL.

**Decisión mía dentro de B:** ECS Fargate detrás de un ALB, con **CloudFront delante de todo**: `/*` va a S3 y `/api/*` va al ALB. Así hay HTTPS sin comprar dominio, un solo origen (sin CORS en producción) y los headers de seguridad se aplican en un solo lugar. Descarto App Runner porque su disponibilidad para cuentas nuevas no es segura.

**Limitación conocida:** el tramo CloudFront → ALB va por HTTP, porque no tenemos dominio para el certificado. El ALB solo acepta tráfico desde la _managed prefix list_ de CloudFront más un header secreto. Esto se documenta en el README.

**Costo estimado:** ~USD 30–45 al mes (ALB, Fargate 0.25 vCPU, RDS t4g.micro). Destruir con `cdk destroy` después de la evaluación.

**Cuenta de AWS:** el usuario no tiene cuenta. **La crea él mismo el martes** (la verificación de tarjeta y teléfono es suya). Las cuentas nuevas reciben créditos del plan gratuito, que deberían cubrir el costo durante la evaluación. Región: `us-east-2` (la política de la organización de la cuenta niega los servicios de carga —CloudFormation, EC2, ECS, RDS— en `us-east-1`, que queda solo para servicios globales como CloudFront e IAM). Al crearla se configura una **alerta de presupuesto** de USD 20 y un usuario IAM o SSO para la CLI; nunca se usan las credenciales root. Después se corre `cdk bootstrap`.

## 5. Backend (`apps/api`)

### 5.1 Arquitectura hexagonal, una carpeta por funcionalidad (#108)

```
apps/api/src/
├── product/                   # Catálogo y stock (S1)
│   ├── domain/                # Product, ProductRepository + token PRODUCT_REPOSITORY
│   ├── application/           # ListProducts (paginado), GetProduct, GetProductStock
│   ├── infrastructure/        # PrismaProductRepository, mapper, seed
│   ├── interfaces/            # ProductsController, DTOs y Swagger
│   └── product.module.ts      # Cablea puertos y casos de uso con useFactory; exporta puertos
├── checkout/                  # GetCheckoutConfig: tarifas + tokens de aceptación (S2)
├── payment/                   # Puerto PaymentGateway (domain/) y adaptador HTTP del
│                              # proveedor con firma de integridad (infrastructure/)
├── transaction/               # Transaction, UnitOfWork, CreateTransaction, applyFinalStatus,
│                              # GetTransactionStatus, ReconcilePendingTransactions (S3–S4)
├── customer/                  # Customer, CustomerRepository, GetCustomer (S3–S4)
├── delivery/                  # Delivery, DeliveryRepository, GetDelivery (S3–S4)
├── shared/
│   ├── domain/                # Result<T,E> (ROP), DomainError, Money, Clock, IdGenerator
│   ├── infrastructure/        # config (parseEnv con zod), PersistenceModule (Prisma), observabilidad
│   └── interfaces/http/       # Sobre de respuesta, filtros, logging, Swagger, validación, health
├── cli/                       # seed, print-database-url (tooling, sin capas)
├── app.module.ts              # Solo importa módulos; ThrottlerGuard global
└── main.ts
```

Cada funcionalidad repite las capas `domain/`, `application/`, `infrastructure/` e `interfaces/` y tiene su módulo de Nest. Las reglas completas (tokens `Symbol` junto al puerto, casos de uso como clases planas, módulos que exportan puertos y nunca adaptadores) están en [`apps/api/CLAUDE.md`](../../../apps/api/CLAUDE.md).

**Regla de dependencias** (la revisan ESLint `import/no-restricted-paths` y `rubric-check`):
`domain/` no importa nada externo; `application/` solo importa `domain/` (propio o de `shared/`); `infrastructure/` e `interfaces/` importan hacia adentro, nunca al revés. **Entre funcionalidades**, una solo usa de otra su `domain/` o un puerto que su módulo exporta (por ejemplo, `transaction` usa el puerto de `payment` y el de `product`). `shared/` no importa ninguna funcionalidad.

### 5.2 ROP

Cada caso de uso devuelve `Promise<Result<Output, DomainError>>` y se compone como pipeline (`andThen`), sin `throw` en `domain` ni en `application`. Los controladores hacen `match` del resultado: con `ok` responden 2xx; con `err`, el filtro lo mapea (404, 409, 422, 502). El tipo `Result` es propio (~50 líneas, con pruebas). No se agrega dependencia, porque implementarlo muestra que entendemos ROP.

### 5.3 Modelo de datos (PostgreSQL + Prisma)

```
Product     (id uuid, name, description, priceInCents int, currency 'COP', stock int ≥ 0,
             imageUrl, createdAt, updatedAt)
Customer    (id, fullName, email unique, phone (10 dígitos, celular CO), createdAt, updatedAt)
Transaction (id, reference unique, productId FK, customerId FK, quantity,
             productAmountInCents, baseFeeInCents, deliveryFeeInCents, totalInCents,
             installments int (1–36),
             status PENDING|APPROVED|DECLINED|VOIDED|ERROR, providerTransactionId null,
             cardBrand, cardLast4, idempotencyKey unique, createdAt, updatedAt)
Delivery    (id, transactionId FK unique, customerId FK, addressLine, city, region,
             status PENDING|ASSIGNED|CANCELLED, createdAt, updatedAt)
```

- El **stock vive en `Product.stock`** y se expone como recurso propio (`GET /api/products/:id/stock`), para cumplir "la API debe tener stock".
- **Tarifas:** tarifa base de 300000 centavos ($ 3.000) y tarifa de envío de 1000000 centavos ($ 10.000), fijas, en `BASE_FEE_IN_CENTS` y `DELIVERY_FEE_IN_CENTS` (env con esos valores por defecto, ya en `parseEnv`). El backend **recalcula siempre** los montos y nunca confía en los que envía el front.
- **Sin código postal:** la vista del modal no lo pide, así que `Delivery` no lo guarda. `region` es el departamento.
- **Seed:** 20 productos escritos a mano (stock alto, bajo y agotado), con imagen WebP 1x/2x, idempotente (`upsert` por id fijo que solo crea), ejecutado en el arranque del contenedor después de `prisma migrate deploy`.

### 5.4 Flujo de pago y stock

1. **Front:** obtiene la configuración del checkout (`GET /api/checkout/config`): tarifas y tokens de aceptación con los enlaces a los términos. El backend los consulta al proveedor con la llave pública.
2. **Front:** tokeniza la tarjeta **directamente con el proveedor**, usando la llave pública. El número y el CVC nunca tocan nuestro backend.
3. **Front:** `POST /api/transactions` con header `Idempotency-Key` (UUID por intento, guardado en Redux).
4. **`CreateTransaction` (pipeline ROP):**
   1. Validar la entrada.
   2. Cargar el producto.
   3. Calcular los montos.
   4. En una sola transacción de BD: crear o actualizar el cliente (por email; si ya existe, se actualizan nombre y celular con los últimos datos), **reservar stock** con `UPDATE ... SET stock = stock - q WHERE id = ? AND stock >= q` (si afecta 0 filas → `OutOfStock`, 409), crear `Transaction PENDING` y `Delivery PENDING`.
   5. Llamar al proveedor (`POST /transactions` con la llave privada y la firma `sha256(reference + amountInCents + currency + integritySecret)`).
   6. Guardar `providerTransactionId`.
   7. Responder `201`.

   Si el proveedor rechaza el pago o nuestra llave no es válida: `ERROR` y se libera el stock (ver la clasificación abajo). Si llega la misma `Idempotency-Key`, se devuelve la transacción existente sin cobrar de nuevo, y **nunca se reintenta `POST /transactions` con la misma `reference`**: el proveedor responde 422 "La referencia ya ha sido usada" aunque el primer intento sí haya cobrado.

5. **Front:** consulta cada ~2 s (máximo ~60 s) `GET /api/transactions/:id`.
6. **`GetTransactionStatus`:** si la transacción sigue `PENDING`, consulta al proveedor y aplica el estado final de forma **idempotente** con `applyFinalStatus` (solo transiciona desde `PENDING`):
   - `APPROVED`: la entrega pasa a `ASSIGNED` (producto asignado) y el stock queda descontado.
   - `DECLINED`, `VOIDED` o `ERROR`: la entrega pasa a `CANCELLED` y **el stock se devuelve**.

   **Transición atómica (decisión del 2026-12-17):** `applyFinalStatus` cambia el estado con `UPDATE ... SET status = ? WHERE id = ? AND status = 'PENDING'`, dentro de la misma transacción de BD que la entrega y el stock, y solo toca la entrega y el stock si esa sentencia afectó 1 fila. Si afectó 0, otro proceso ya la resolvió y se devuelve la vista actual. El polling del front, el reconciliador y dos tareas de ECS durante un deploy pueden resolver la misma transacción a la vez; leer y luego escribir devolvería el stock dos veces.

**Fallas inciertas y reservas abandonadas (decisión mía):**

- Se distingue el **rechazo definitivo** del proveedor del **resultado desconocido**, según su respuesta (contrato confirmado en el sandbox el 2026-12-17):

  | Operación y respuesta del proveedor                                                                                                                                    | Error del puerto                                                                                         | Efecto                                                                            |
  | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
  | `createCardPayment`: 422 (firma, token, monto, referencia repetida, aceptación) u otro 4xx que no sea 401, 403, 404 ni 429; o estado final `DECLINED`/`VOIDED`/`ERROR` | `PAYMENT_REJECTED`                                                                                       | `ERROR` y se libera el stock                                                      |
  | `createCardPayment`: 401, 403 o 404 (nuestra llave o URL mal configurada)                                                                                              | `PAYMENT_PROVIDER_UNAVAILABLE` (502) con `details.reason: 'PROVIDER_CONFIG'` y log de error sin la llave | `ERROR` y se libera el stock: el proveedor nunca creó el pago                     |
  | `createCardPayment`: 429, 5xx, timeout, red caída, 3xx o cuerpo no JSON                                                                                                | `PAYMENT_PROVIDER_UNAVAILABLE`                                                                           | la transacción **sigue `PENDING`**; nunca se libera stock sin saber si hubo cobro |
  | `getPayment`, `findPaymentByReference`, `getAcceptance`: cualquier fallo (con log de error si es 401, 403 o 404)                                                       | `PAYMENT_PROVIDER_UNAVAILABLE`                                                                           | la transacción **sigue `PENDING`**: el pago ya existe en el proveedor             |

  Un 401 no es un rechazo del pago: con una llave mal configurada el comprador no debe ver "tu tarjeta fue rechazada".

- Un **reconciliador** en el backend (`@nestjs/schedule` 6.1.3, cada 5 min) toma las transacciones `PENDING` con más de 5 min. No usa locking distribuido: durante un deploy pueden correr dos tareas a la vez, y es seguro porque cada transición es la actualización condicional de arriba.
  - Si tienen `providerTransactionId`, consulta al proveedor y aplica el estado final con la misma lógica idempotente de `GetTransactionStatus`.
  - Si no lo tienen y tienen más de 15 min, busca por `reference` en el proveedor. Si no existe, pasa a `ERROR` y libera el stock.
- Con esto, cerrar la pestaña no deja stock bloqueado para siempre.

> **Decisión mía:** reservar el stock al crear la transacción, en vez de descontarlo al final. El enunciado dice que se actualice el stock al completar el pago. Reservar y liberar cumple eso y además evita sobreventa si dos clientes pagan la última unidad a la vez. Se documenta en el README.

> Webhook de eventos del proveedor: **fuera de alcance**, se agrega solo si sobra tiempo. Con la consulta periódica alcanza.

### 5.5 Endpoints (prefijo `/api`, Swagger público en `/api/docs`)

| Método | Ruta                  | Respuesta                                                                                                 |
| ------ | --------------------- | --------------------------------------------------------------------------------------------------------- |
| GET    | `/health`             | 200 `{status:'ok'}`                                                                                       |
| GET    | `/products`           | 200 lista paginada con stock (`page` ≥ 1, por defecto 1; `limit` 1–50, por defecto 10; `meta.pagination`) |
| GET    | `/products/:id`       | 200 / 404                                                                                                 |
| GET    | `/products/:id/stock` | 200 `{productId, available}` / 404                                                                        |
| GET    | `/checkout/config`    | 200 tarifas + tokens de aceptación con sus enlaces                                                        |
| POST   | `/transactions`       | 201 / 400 validación / 404 producto / 409 sin stock o key reutilizada con otro cuerpo / 502 proveedor     |
| GET    | `/transactions/:id`   | 200 estado (sincroniza si está PENDING) / 404                                                             |
| GET    | `/customers/:id`      | 200 (datos mínimos, email enmascarado) / 404                                                              |
| GET    | `/deliveries/:id`     | 200 / 404                                                                                                 |

### 5.6 Documentación Swagger (OpenAPI 3) robusta

Pedido explícito del usuario: documentación explícita, con casos borde y todos los tipos de respuesta.

- **Un DTO de respuesta por endpoint** (clases con `@ApiProperty`: descripción, ejemplo, formato, `enum`, `nullable` y rangos). Nada de `any` ni de objetos sin tipo.
- **Formato único: el sobre de respuesta** `{ status, meta: { traceId, pagination? }, code, message, data }`, en éxito y en error, con camelCase, mensajes en español, fechas ISO 8601 UTC y campos sin valor en `null`. Las reglas completas y el catálogo de `code` están en [`docs/api/conventions.md`](../../api/conventions.md), que es la fuente vigente (decisión del owner del 2026-12-16; reemplaza a Problem Details, RFC 9457).
- **Cada operación documenta todos sus códigos posibles** (`@ApiResponse` por código), cada uno con **ejemplos con nombre**, uno por caso borde. Por ejemplo, en `POST /transactions`:
  - 201: creada `PENDING`.
  - 200: repetición idempotente (misma key y mismo cuerpo, devuelve la existente).
  - 400: cuerpo inválido (un ejemplo por tipo: email mal formado, cantidad 0, campo extra no permitido, UUID inválido).
  - 404: producto inexistente.
  - 409: sin stock suficiente; misma `Idempotency-Key` con otro cuerpo.
  - 422: token de tarjeta (incluido uno con formato inválido) o de aceptación rechazado por el proveedor, firma inválida o referencia ya usada.
  - 429: límite de peticiones.
  - 502: proveedor no disponible (la transacción queda `PENDING` y se reconcilia) o llave del proveedor mal configurada (la transacción pasa a `ERROR` y se libera el stock).
  - 500: error inesperado (sin detalles internos).
- **Headers documentados:** `Idempotency-Key` (obligatorio, UUID v4), `X-RateLimit-*` y `Retry-After`.
- **Descripción general de la API** (en `DocumentBuilder`): el flujo de pago paso a paso, el diagrama de estados de la transacción (`PENDING → APPROVED|DECLINED|VOIDED|ERROR`), qué datos nunca recibe la API (número de tarjeta, CVC), montos en centavos COP y cómo funciona la reconciliación.
- Tags por recurso (`Products`, `Stock`, `Checkout`, `Transactions`, `Customers`, `Deliveries`, `Health`) y `operationId` estables.
- El **`openapi.json` se genera** con un script (`pnpm --filter api openapi:export`) y se versiona en `docs/api/openapi.json`. El CI falla si el archivo versionado no coincide con el generado. Una prueba recorre el documento y falla si alguna operación no declara al menos una respuesta 2xx y una 4xx, o si una respuesta no tiene ejemplo.
- Se publica en `/api/docs` (Swagger UI) y `/api/docs-json`. Si sobra tiempo, también una colección de Postman generada desde el OpenAPI.

### 5.7 Seguridad (OWASP)

- Validación estricta: `ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform`; IDs como UUID.
- Helmet en Nest y `@nestjs/throttler` (por ejemplo, 10 POST por minuto por IP en `/transactions`).
- CORS cerrado al dominio de CloudFront (en local, a `localhost`).
- Secretos en AWS Secrets Manager, inyectados como variables de entorno en la task de ECS.
- Logs JSON de una línea con `traceId`, sin PII ni tokens (formato en `docs/api/conventions.md` §8).
- Errores sin stack traces al cliente.

## 6. Frontend (`apps/web`)

### 6.1 Stack

Vite, React 18 con TypeScript, Redux Toolkit (slices y thunks, flujo Flux), React Router 6, **Tailwind v4 con tema propio** (`@theme` en CSS: sin la paleta ni las escalas por defecto, solo nuestros tokens, para el bono de CSS), axios 1.22.0 (una instancia con interceptores), react-hook-form + zod para formularios (§6.7), Jest con `babel-jest`, jsdom y Testing Library.

### 6.2 Estructura y diseño atómico

```
apps/web/src/
├── app/               # router.tsx, store/ (store, hooks) y middleware de persistencia
├── shared/
│   ├── design-system/ # theme.css (@theme) y Foundations.mdx
│   ├── ui/            # atoms/, molecules/, templates/ (piezas sin dominio)
│   ├── api/           # instancia de axios, interceptores, ApiError, tipos del sobre
│   └── lib/           # formatCOP, utilidades de tarjeta, useFocusTrap
├── catalog/           # api/, store/ (slice), components/ (ProductCard), screens/ProductScreen
├── checkout/          # api/, store/, components/ (CardForm, DeliveryForm, PaymentModal,
│                      # SummaryBackdrop), schemas zod, screens/SummaryScreen
└── transaction/       # api/, store/, components/ (TransactionResult), screens/ResultScreen
```

Screaming architecture por dominio (`catalog`, `checkout`, `transaction`) más `shared/` y `app/`. Los organismos y componentes con dominio viven en `<dominio>/components/`; no hay carpeta `src/components/` global. Cada pantalla o componente vive en su carpeta (`Nombre.tsx`, `Nombre.stories.tsx`, `Nombre.spec.tsx`, `index.ts` que solo reexporta). Las importaciones van siempre por la carpeta y el alias `@/`.

Reglas (validadas con ESLint): `shared/` no importa dominios; un dominio importa de otro solo por su `index.ts`; no se importa el archivo interno de una carpeta de componente; un átomo no importa moléculas ni plantillas. Solo las pantallas y los organismos contenedores leen el store. Todos los estilos salen de los tokens de Tailwind: ningún color ni tamaño se escribe a mano fuera de `shared/design-system/`.

### 6.3 Pantallas (las 5 del enunciado)

1. **Producto** (`/`): catálogo paginado de los 20 productos sembrados (10 por página y botón "Ver más productos"), con descripción, precio y stock; selector de cantidad; botón "Pagar con tarjeta de crédito" (deshabilitado sin stock).
2. **Modal de tarjeta y entrega** (bottom sheet, "Paso 1 de 2"): número con detección de marca (logos VISA y Mastercard) y validación Luhn, nombre en la tarjeta, vencimiento `MM/AA`, CVC, cuotas (1, 3, 6 o 12); nombre completo, correo, celular, dirección, ciudad y departamento; checkbox de términos y de tratamiento de datos con los dos enlaces del proveedor. Reglas en §6.7.
3. **Resumen** (`/checkout/summary`): _backdrop_ (estilo Material) con el monto del producto, la tarifa base, la tarifa de envío, el total y el botón de pagar.
4. **Resultado** (`/checkout/result`): aprobado o rechazado, con el detalle.
5. **Volver al producto**, con el stock recargado.

La fuente visual de cada pantalla y sus estados es el artifact de Vistas (`project/<pantalla>/m375.dc.html`), y la de cada componente, el artifact del Design System; los enlaces y el procedimiento están en [`apps/web/CLAUDE.md`](../../../apps/web/CLAUDE.md) ("Fidelidad al diseño", #102).

### 6.4 Estado y resiliencia

- Slices: `catalog` (productos), `checkout` (paso, productId, cantidad, cliente, entrega, `cardMeta`, `idempotencyKey`) y `transaction` (id, estado).
- **Persistencia:** un _listener middleware_ guarda en `localStorage` un subconjunto seguro y lo rehidrata al cargar. **Nunca se persisten el número de tarjeta, el CVC ni la fecha completa.** Solo se guardan el token del proveedor, la marca y los últimos 4 dígitos.
- Si se refresca en el paso 2 sin token, hay que reingresar la tarjeta; el resto del formulario se conserva.
- Si se refresca en el paso 4 con estado `PENDING`, la consulta periódica se reanuda.

### 6.5 Sistema de diseño

- Los tokens viven en `apps/web/src/shared/design-system/theme.css` como tema de Tailwind v4 (`@theme`): los grupos por defecto (`--color-*`, `--text-*`, `--font-*`, `--font-weight-*`, `--leading-*`, `--radius-*`, `--shadow-*`, `--breakpoint-*`) se reinician con `initial` y solo existen los tokens aprobados; `--z-*` y `--duration-*` van en `:root`. El reset lo pone el preflight de Tailwind.
- Paleta y tipografía **inspiradas en el estilo visual del proveedor**, definidas como tokens con nombres propios (`--color-primary-500`, `--color-accent`, etc.), sin ninguna referencia a la marca.
- **Antes de construir componentes**, publicamos una página privada de vista previa (artifact) con los tokens y los átomos principales para que el usuario los apruebe. Esa vista previa es solo para revisión y no entra al repo como marca.
- Esa aprobación **solo bloquea el estilo visual de los componentes**. `lib/`, los slices, los servicios y la estructura de las pantallas pueden empezar el día 1 sin esperarla.
- Mobile-first: base de 320 a 375 px, breakpoints de tablet (`48rem`) y desktop (`64rem`) en `theme.css`, y layout con flexbox y grid.

### 6.6 Storybook (pedido del usuario)

- **Storybook 8 con el builder de Vite** en `apps/web/.storybook`. Es la **documentación viva del sistema de diseño**: una página MDX de _Foundations_ (colores, tipografía, espaciado, radios y sombras, leídos de `theme.css`) y la jerarquía `Atoms/`, `Molecules/`, `Organisms/`, `Templates/`.
- **Toda pieza de `components/` tiene su `*.stories.tsx`** con los estados relevantes: por defecto, deshabilitado, error, cargando y, en tarjetas, VISA, Mastercard y desconocida. Las stories corren en viewport móvil por defecto (addon de viewport, iPhone SE).
- Addons: `essentials`, `a11y` (accesibilidad) e `interactions`.
- **Las stories se reutilizan en las pruebas de Jest** con `composeStories`, así no se repiten los fixtures. Los archivos `*.stories.tsx` se excluyen de la cobertura.
- Se publica en **GitHub Pages** con un workflow propio, y la URL va en el README.
- Storybook documenta lo construido; la referencia visual sigue siendo el artifact (Design System y Vistas, #102). Las stories deben dejar comparar cada pieza con su artifact a simple vista.

### 6.7 Formularios y modal (decisiones del owner, 2026-12-17)

- **Formularios:** `react-hook-form` 7.93.0 con `@hookform/resolvers` 5.9.2 y `zod` 4.6.7 (la misma versión que la API). Los esquemas zod viven en `checkout/` y reutilizan las utilidades de `shared/lib` (Luhn, marca, vencimiento, celular). El número y el CVC solo existen en el estado del formulario y se descartan al tokenizar.
- **Modal:** hook propio `useFocusTrap` en `shared/lib` (Tab cíclico dentro del modal, Esc cierra, el foco vuelve al botón que lo abrió). Sin dependencia.
- **Reglas de validación:**

  | Campo                           | Regla                                                                              |
  | ------------------------------- | ---------------------------------------------------------------------------------- |
  | Número de tarjeta               | Luhn y marca VISA o Mastercard; se aceptan espacios y guiones al pegar             |
  | Nombre en la tarjeta            | Obligatorio, 2–60 caracteres                                                       |
  | Vence                           | `MM/AA`, mes 01–12, no vencida                                                     |
  | CVC                             | 3 o 4 dígitos                                                                      |
  | Cuotas                          | 1, 3, 6 o 12 (la API acepta 1–36); sujeto a lo que acepte el sandbox del proveedor |
  | Nombre completo                 | Obligatorio, 2–120 caracteres                                                      |
  | Correo                          | Email válido                                                                       |
  | Celular                         | 10 dígitos que empiezan por 3 (celular colombiano); se aceptan espacios            |
  | Dirección, Ciudad, Departamento | Texto libre, 2–120 caracteres                                                      |
  | Términos                        | Casilla obligatoria                                                                |

- **Mensajes** (los del artifact de Vistas): "Revisa el número de la tarjeta.", "Solo aceptamos VISA y Mastercard", "La tarjeta está vencida.", "El CVC tiene 3 o 4 dígitos." y, si falla la tokenización, la alerta "No pudimos validar tu tarjeta." con el botón "Reintentar". La ayuda de cuotas dice "Elige 1, 3, 6 o 12 cuotas.". Los mensajes que el artifact no muestra quedan decididos así: "Campo obligatorio" (vacío o bajo el mínimo de caracteres; el máximo lo impone `maxLength` en el input), "Email inválido" y "Celular inválido". La API valida las mismas longitudes (2–120; nombre en la tarjeta, 2–60).

## 7. Infraestructura (`infra/`, AWS CDK en TypeScript)

- **VPC:** 2 AZ, subredes públicas para Fargate (IP pública, sin NAT Gateway para ahorrar) y subredes aisladas para RDS.
- **RDS PostgreSQL 16:** t4g.micro, single-AZ, credenciales en Secrets Manager.
- **ECR + ECS Fargate Spot:** 0.25 vCPU / 0.5 GB, 1 tarea deseada (durante un deploy pueden convivir 2), health check en `/api/health`. RDS y ECS se pausan entre revisiones y se destruyen con `cdk destroy` al terminar.
- **ALB:** su security group solo acepta la prefix list de CloudFront.
- **S3 privado + CloudFront** con OAC: behavior `/api/*` hacia el ALB sin caché y fallback SPA con una CloudFront Function `spa-rewrite` solo en el behavior de la web (sin `errorResponses`, que aplicarían también a la API y devolverían un 404 de la API como 200 con HTML). La _Response Headers Policy_ incluye HSTS, CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
- **Deploy:** el primer día, `cdk deploy` desde la máquina local (esqueleto que responde `/api/health` y una página vacía). Después, si da el tiempo, GitHub Actions con OIDC despliega al hacer merge a `main`.
- La URL y las llaves del proveedor llegan como parámetros o secretos de despliegue y **nunca se escriben en el código**. `.env.example` solo trae nombres de variables con valores vacíos.
- **Las credenciales sandbox ya existen** (vienen en el enunciado, que el usuario tiene fuera del repo). En local van en `.env` (ignorado) y en AWS en Secrets Manager. El dominio del proveedor (por ejemplo para el `connect-src` del CSP y la URL de tokenización del front) se lee de variables de entorno al momento de `cdk deploy` y del build. `cdk.context.json` se ignora en git y nada del proveedor se escribe en código CDK.
- **Términos protegidos (pedido del usuario: el repo público no debe saber cuáles son):**
  - **Dónde viven:** solo fuera del repo. Se resuelven en este orden:
    1. La variable de entorno `GUARD_TERMS` (separada por comas).
    2. El archivo `.local/guard-terms.txt` (la carpeta `.local/` está en `.gitignore`).
    3. En GitHub, el secreto de Actions `GUARD_TERMS`. Los secretos no son visibles en repos públicos y GitHub los enmascara en los logs.
  - **Qué hay en el repo:** solo el código genérico del guardián (`scripts/content-guard`), que recibe la lista de afuera. Ningún archivo versionado contiene los términos, ni siquiera cifrados o en hash.
  - **Fallan cerrados:** si no hay lista, el hook, el CI y `rubric-check` dan FAIL.
  - **Nunca imprimen el término encontrado.** Reportan "término protegido #N en `ruta:línea`", porque los logs de Actions de un repo público son públicos.
  - **Worker programado:** el workflow `content-guard.yml` corre **cada 6 horas** (cron) y también cuando se crea o edita una issue, un PR o un comentario. Revisa con el secreto lo que los hooks de git no ven: títulos, cuerpos y comentarios de issues y PRs, nombres de ramas, descripción y topics del repo, y el historial completo. Si encuentra algo, falla con la ubicación, sin el término. El archivo del workflow es público, pero solo revela que existe un guardián, no qué protege.

### 7.1 Ambientes: QA y producción (pedido del usuario: costo mínimo)

| Ambiente       | Rama   | Status en el tablero | Web                            | API y base de datos                                                                                                            | Costo                                     |
| -------------- | ------ | -------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| **QA**         | `qa`   | **QA**               | Cloudflare Pages (plan gratis) | Railway (plan Free, USD 5/mes de uso, los servicios se duermen sin tráfico): contenedor del **mismo Dockerfile** + Postgres 16 | ~USD 0                                    |
| **Producción** | `main` | **Done**             | S3 + CloudFront                | ECS Fargate + ALB + RDS (§7)                                                                                                   | ~USD 35–45/mes (créditos de cuenta nueva) |

- **Por qué se llama QA y no staging:** no replica la infraestructura de producción; valida la aplicación (mismo Dockerfile, misma versión de Postgres, sandbox del proveedor). Se documenta en el ADR `0006-qa-environment-off-aws.md` y en el README.
- **Mismo origen en QA:** una Pages Function en `apps/web/functions/api/[[path]].ts` reenvía `/api/*` hacia la URL de Railway (variable de entorno de Pages, nunca en el código). El navegador ve un solo dominio, igual que con CloudFront en producción, y el build del front es idéntico en ambos ambientes (`/api` relativo).
- **Headers de seguridad en QA:** `apps/web/public/_headers`, con los mismos valores que la Response Headers Policy de CloudFront. El `connect-src` del proveedor se inyecta en el build.
- **Fallback SPA en QA:** Cloudflare Pages sirve `index.html` para rutas desconocidas cuando no hay `404.html`.
- **Despliegue de QA:** en `push` a `qa`, GitHub Actions construye el front y lo sube con `wrangler pages deploy` (direct upload; no consume builds de Cloudflare), y despliega la API con la CLI de Railway (`railway up`). Railway corre las migraciones y el seed igual que en producción.
- **Despliegue de producción:** en `push` a `main` (§7, OIDC + `cdk deploy`).
- **Secretos por ambiente** con GitHub Environments `qa` y `production`: `RAILWAY_TOKEN`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, y las llaves y la URL del proveedor en cada uno. `production` puede exigir aprobación manual antes de desplegar.
- **Cuentas que crea el usuario:** Railway, Cloudflare y AWS. Los nombres de los proyectos en esas plataformas son neutrales (`card-checkout-qa`, `card-checkout-web`).
- **Riesgo aceptado:** si Railway agota los USD 5 del mes, pausa el servicio (no cobra). QA queda caído hasta el mes siguiente o hasta subir al plan Hobby (USD 5/mes).

## 8. Monorepo

**pnpm 10 workspaces** (`pnpm@10.34.10` en `packageManager`, lockfile único, `only-allow pnpm`; Node 22 en `.nvmrc` y en `engines`), sin Turborepo ni Nx: con 3 paquetes no hacen falta. Los comandos de un paquete se corren con `pnpm --filter <api|web|infra> <script>`.

```
/
├── apps/
│   ├── api/                 # Nest (CLAUDE.md propio)
│   └── web/                 # React (CLAUDE.md propio)
├── infra/                   # AWS CDK
├── scripts/
│   ├── content-guard/       # guardián de términos protegidos
│   ├── readme-sync/         # bloques gen:* del README
│   └── rubric-check/        # verificador determinista (§10)
├── docs/
│   ├── superpowers/specs/   # este diseño
│   ├── superpowers/plans/   # plan de implementación
│   └── adr/                 # decisiones cortas (stock reservado, CloudFront→ALB, ...)
├── .claude/
│   ├── agents/              # §9.2
│   ├── skills/              # rubric-check, issue-workflow
│   └── settings.json        # permisos y hooks compartidos
├── .github/
│   ├── workflows/ci.yml
│   ├── ISSUE_TEMPLATE/      # feature.yml, bug.yml
│   └── pull_request_template.md
├── .husky/                  # pre-commit, commit-msg
├── CLAUDE.md                # contexto raíz
└── README.md
```

No se crea un paquete compartido de tipos: el contrato entre front y back es Swagger. Compartir tipos acoplaría las capas sin necesidad.

## 9. Proceso: herramientas, agentes y GitHub

### 9.1 Contexto para la IA

- **`CLAUDE.md` raíz:** propósito, regla del nombre prohibido, mapa del monorepo, comandos, convenciones de git, definición de "terminado" (pruebas, lint, cobertura y `rubric-check` sin regresiones) y enlace a este diseño.
- **`apps/api/CLAUDE.md`:** reglas hexagonales, ROP, convenciones de nombres y cómo probar cada capa (dominio y casos de uso con _fakes_ de los puertos; adaptadores con HTTP simulado).
- **`apps/web/CLAUDE.md`:** reglas atómicas, uso de tokens, qué se persiste y qué jamás, y cómo probar componentes y slices.
- **graphify:** se genera el grafo del repo después del andamiaje y en cada hito, para que los agentes naveguen por él. La salida (`graphify-out/`) no se versiona.
- **superpowers:** `writing-plans` produce el plan; `subagent-driven-development` lo ejecuta; `test-driven-development` se usa en cada tarea; `requesting-code-review` va antes de cada PR; `verification-before-completion` va antes de cerrar una issue.

### 9.2 Agentes (`.claude/agents/`)

| Agente           | Responsabilidad                                                                               | Herramientas                             |
| ---------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `api-builder`    | Implementa issues del backend respetando hexagonal, ROP y TDD                                 | Lectura y escritura, `npm` en `apps/api` |
| `web-builder`    | Implementa issues del frontend: diseño atómico, tokens, Redux y TDD                           | Lectura y escritura, `npm` en `apps/web` |
| `infra-builder`  | CDK, Dockerfile, CI/CD                                                                        | Lectura y escritura, `cdk`, `docker`     |
| `code-reviewer`  | Revisa el diff contra CLAUDE.md: SOLID, límites de capas, nombres, secretos, nombre prohibido | Solo lectura                             |
| `rubric-auditor` | Corre `rubric-check`, interpreta los fallos y propone qué issue los resuelve                  | Solo lectura + script                    |

### 9.3 Skills propias (`.claude/skills/`)

- **`rubric-check`:** envuelve el script de §10.
- **`issue-workflow`:** dado un número de issue, crea la rama `tipo/<n>-slug`, aplica TDD, hace commits convencionales, corre las verificaciones y abre el PR con `Closes #n` y la plantilla.

### 9.4 GitHub

- Repo público **`card-checkout`** (elegido por el usuario).
- **Issues:** se crean de a una, al empezar cada parte del plan. Llevan etiquetas `area:api|web|infra|repo` y `type:feat|test|chore|docs|ci`, y un milestone por slice vertical (S0–S5). Usan la plantilla de feature: contexto, criterios de aceptación verificables y fuera de alcance.
- **Tablero:** GitHub Project `card-checkout`, con status **Todo → In Progress → QA → Done**.
- **Ramas:** `main` es producción, `qa` es el ambiente de QA, y las ramas de trabajo (`feat/12-create-transaction-use-case`, `chore/`, `test/`, `docs/`, `ci/`, `fix/`) salen de `qa`.
  - Flujo normal: rama de trabajo → **PR hacia `qa`** → PR de release `qa` → `main` (título `release: <fecha>`).
  - Hotfix: `hotfix/<n>-slug` sale de `main`, vuelve con PR a `main` y luego se hace un back-merge de `main` a `qa`.
- **Conventional Commits** con scope (`feat(api): ...`, `test(web): ...`), validados con commitlint en el hook `commit-msg`.
- **PRs:** uno por issue, con plantilla (qué, por qué, cómo se probó, checklist), **merge commit sin squash** para que el historial muestre el avance, y `Closes #n` en el cuerpo.
- **Automatización del tablero** (workflow `project-status.yml`). Usa el secreto `PROJECT_TOKEN`, un token personal con permiso `project`, porque el token automático de Actions no puede editar Projects de usuario. GitHub solo cierra issues por `Closes #n` cuando el merge es en la rama por defecto (`main`), así que el workflow hace el resto:

  | Evento                                        | Status                           | Issue                                                        |
  | --------------------------------------------- | -------------------------------- | ------------------------------------------------------------ |
  | Issue creada                                  | Todo                             | Se agrega al tablero                                         |
  | PR abierto hacia `qa` que referencia la issue | In Progress                      |                                                              |
  | PR integrado en `qa`                          | QA (tras desplegar QA)           | Sigue abierta                                                |
  | PR de release integrado en `main`             | Done (tras desplegar producción) | Se cierra (todas las issues en QA cuyo PR ya está en `main`) |

- **`main` y `qa` protegidas:** sin push directo; requieren PR con el CI en verde. `main` solo acepta PRs desde `qa` o desde `hotfix/*` (lo verifica un check del workflow de CI).
- **Hooks de Husky:**
  - `pre-commit`: lint-staged (ESLint y Prettier sobre lo staged), gitleaks y **content-guard** sobre los archivos staged.
  - `commit-msg`: commitlint y **content-guard** sobre el mensaje.
- **CI (`ci.yml`)** en cada PR: instalación, lint, typecheck, pruebas con cobertura (front y back), build, gitleaks y `rubric-check --offline`.
- README en el idioma del repo (español), con secciones obligatorias: descripción, URLs desplegadas, Swagger, arquitectura (diagrama), modelo de datos (diagrama Mermaid ER), flujo de pago, decisiones (ADRs), cómo correr en local, tabla de cobertura, seguridad y uso de IA.

## 10. Verificador determinista (`scripts/rubric-check`)

Script de Node sin LLM: **mismo estado del repo y del despliegue → mismo resultado**. Imprime una tabla (ítem, puntos, PASS/FAIL/MANUAL, evidencia), escribe `rubric-report.json` y sale con código ≠ 0 si falla algún ítem base. Con `--offline` omite los chequeos de red (modo CI).

| Chequeo              | Método                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nombre prohibido     | Búsqueda sin distinguir mayúsculas en archivos versionados, `git log --all -p`, mensajes, nombres de ramas y nombre del remoto                                                 |
| Sin secretos         | gitleaks + patrones de llaves del proveedor en el historial                                                                                                                    |
| README               | Encabezados obligatorios presentes, URLs válidas, tabla de cobertura que coincide con `coverage-summary.json`                                                                  |
| Cobertura            | `apps/*/coverage/coverage-summary.json` ≥ 85 en lines, statements, functions y branches                                                                                        |
| Stack                | `react`, `@reduxjs/toolkit`, `@nestjs/core` y `jest` en los package.json; sin otros frameworks prohibidos                                                                      |
| Hexagonal            | Ningún import de `@nestjs`, `@prisma` ni `infrastructure` desde `domain/` o `application/`                                                                                     |
| ROP                  | Todos los `src/*/application/*.use-case.ts` exportan una función o clase que retorna `Result` (análisis con el compilador de TS) y no hay `throw` en `domain` ni `application` |
| Redux                | Existe un store con slices y no hay estado global ad hoc                                                                                                                       |
| Datos sensibles      | Ningún campo de PAN o CVC en el código de persistencia del front ni en los DTO del back                                                                                        |
| Imágenes             | Todas las `<img>` tienen `width`, `height` y `loading`; los assets son WebP y pesan menos de 200 KB                                                                            |
| Seed                 | El script de seed existe y crea al menos 1 producto                                                                                                                            |
| Conventional commits | Todos los commits de `main` cumplen el formato                                                                                                                                 |
| Despliegue (online)  | `GET` a la URL de CloudFront → 200; `/api/health` → 200; `/api/products` → lista no vacía; `/api/docs` → 200                                                                   |
| Headers (online)     | HSTS, CSP, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy` presentes; HTTP redirige a HTTPS                                                                    |
| OpenAPI              | `docs/api/openapi.json` coincide con el generado; cada operación tiene 2xx y 4xx con ejemplos; las respuestas usan el sobre de `docs/api/conventions.md`                       |
| Storybook            | Cada componente en `components/**` tiene un `*.stories.tsx` hermano; `build-storybook` termina sin errores                                                                     |
| Flujo completo       | **MANUAL** (o PASS si existe y pasa la e2e opcional)                                                                                                                           |

## 11. Pruebas

- **Backend:** el dominio y los casos de uso con _fakes_ en memoria de los puertos (la mayor parte de la cobertura). Los adaptadores Prisma, con el cliente simulado (`jest-mock-extended`) en las pruebas unitarias y, además, una prueba de integración contra Postgres real (`apps/api/test/integration/*.int-spec.ts`, `jest.int.config.ts`) que corre en el CI con un servicio de Postgres. La concurrencia de `applyFinalStatus` se prueba en la de integración. El adaptador del proveedor, con `fetch` simulado. Los controladores, con `@nestjs/testing` y supertest.
- **Frontend:** `lib/` (Luhn, marcas, formatos), slices y thunks con un store real y servicios simulados, componentes con Testing Library, middleware de persistencia.
- `coverageThreshold` global de 85 en ambos proyectos; el CI falla si baja.
- Se excluyen de la cobertura solo `main.ts`, los módulos de wiring y los archivos de configuración, y la lista se documenta.

## 12. Cronograma

**Vigente (2026-12-17):** entrega límite **viernes 2026-12-18, 10:00**; meta interna **jueves 2026-12-17, 20:00**. Si la meta interna no alcanza, este es el orden:

1. Flujo de pago completo desplegado en QA y producción (flujo, API y nube: 60 pts).
2. Cobertura ≥ 85 en front y back (30 pts).
3. README, headers y bonos baratos.
4. Al final: Storybook en GitHub Pages, Cypress y webhook.

Plan original (2026-12-15), como referencia:

| Día              | Entregables                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Martes 15**    | **El usuario crea la cuenta de AWS** (alerta de presupuesto, IAM/SSO, `cdk bootstrap`). Diseño aprobado → plan → issues en GitHub. Base del repo: monorepo, ESLint, Prettier, Husky, commitlint, gitleaks, hook del nombre, CI, CLAUDE.md, agentes y skills. Tokens del diseño y vista previa aprobada. |
| **Miércoles 16** | Temprano: **esqueleto desplegado en AWS** (el mayor riesgo, primero). Backend: dominio, casos de uso, adaptadores, endpoints y pruebas. Frontend, en paralelo con otro agente: átomos → organismos → pantallas, store y persistencia.                                                                   |
| **Jueves 17**    | Integración real con el sandbox en AWS, cobertura ≥ 85, headers, README, `rubric-check` en verde, prueba en varios navegadores. Si sobra tiempo: e2e con Cypress del camino feliz y webhook. **Entrega en la noche.**                                                                                   |

## 13. Decisiones tomadas por mí (revisables)

1. ECS Fargate + ALB detrás de CloudFront (y no App Runner), con la limitación HTTP entre CloudFront y el ALB.
2. Reservar el stock al crear la transacción y liberarlo si falla.
3. Tokenización de la tarjeta en el front; el backend nunca ve el número.
4. Consulta periódica en vez de webhook.
5. Tipo `Result` propio en vez de una librería.
6. Tailwind v4 con tema propio, sin paleta por defecto.
7. ~~npm workspaces sin orquestador~~ → pnpm 10 workspaces sin orquestador (decisión 17).
8. ~~Catálogo de 3 productos en la pantalla 1~~ → 20 productos paginados (decisión 18).
9. Merge commits sin squash.
10. UI, README y documentación en español; código, nombres y commits en inglés.
11. Reconciliador programado cada 5 min; un timeout del proveedor nunca libera stock.
12. Región `us-east-2`; alerta de presupuesto de USD 20.
13. ~~Errores con Problem Details (RFC 9457)~~ → sobre de respuesta único de `docs/api/conventions.md` (decisión del owner, 2026-12-16), y `openapi.json` versionado con chequeo de desvío en el CI.
14. Storybook publicado en GitHub Pages; stories reutilizadas en Jest con `composeStories`.
15. Ambiente QA en Railway y Cloudflare Pages (decidido con el usuario); Pages Function como proxy de `/api` para tener el mismo origen que producción.
16. Ramas `qa` → `main`, con hotfix desde `main`; el workflow propio mueve las tarjetas y cierra las issues al llegar a `main`.
17. pnpm 10 en vez de npm workspaces (owner, 2026-12-16, #37).
18. Catálogo de 20 productos paginado con "Ver más productos" (owner, 2026-12-16, S1).
19. API organizada por funcionalidad con las capas hexagonales dentro (owner, 2026-12-17, #108).
20. Los artifacts de Design System y Vistas son la fuente visual (owner, 2026-12-17, #102).
21. Formularios con react-hook-form + zod; modal con `useFocusTrap` propio; celular colombiano; cuotas 1, 3, 6 o 12 (owner, 2026-12-17, #114).
22. `applyFinalStatus` como actualización condicional `WHERE status = 'PENDING'`; el reconciliador no necesita locking (2026-12-17, #114).
23. `Transaction.installments` en el modelo y sin `Delivery.postalCode`; el cliente se actualiza con los últimos datos de su email (2026-12-17, #114).
24. Fargate Spot y pausa de RDS/ECS entre revisiones (owner, 2026-12-15).
25. 401 y 403 del proveedor son errores de configuración, no rechazos de pago (owner, 2026-12-17, #116). Monto mínimo del sandbox: 150000 centavos; cuotas 1, 3, 6 y 12 confirmadas; tarjetas de prueba de aprobación y de rechazo en el plan, tarea 8.

## 14. Para el constructor

Nada queda a criterio del constructor (2026-12-17, #114):

- ORM: Prisma 5.22.0, solo en `infrastructure/`.
- Tarifas: §5.3. Textos de la UI: los del artifact de Vistas y §6.7. Imágenes: 20 WebP 1x/2x de S1.
- Pruebas de los adaptadores Prisma: §11.
- Breakpoints y escala tipográfica: `theme.css` (#17) y el artifact del Design System.

Si una issue necesita algo que no está aquí ni en el plan, se bloquea (`claude:blocked`) con 2–4 opciones; no se elige.
