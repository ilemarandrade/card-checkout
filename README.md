<div align="center">

# 💳 Card Checkout

**Compra un producto con tarjeta de crédito desde el celular, en 5 pantallas, contra el sandbox de un proveedor de pagos.**

[![CI](https://github.com/ilemarandrade/card-checkout/actions/workflows/ci.yml/badge.svg)](https://github.com/ilemarandrade/card-checkout/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm&logoColor=white)
![Licencia](https://img.shields.io/badge/licencia-MIT-blue)

</div>

| Enlace                                                                     | Para qué sirve                                                                                             |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 🛍️ [App en producción](https://d1suu2n3xh3ib4.cloudfront.net)              | La tienda real: compra un producto con una tarjeta del sandbox.                                            |
| 🧪 [App en QA](https://card-checkout-web.pages.dev)                        | El mismo flujo en el ambiente de pruebas.                                                                  |
| 📚 [Swagger de producción](https://d1suu2n3xh3ib4.cloudfront.net/api/docs) | La API documentada y probable (`POST /api/transactions` exige `Idempotency-Key`).                          |
| 📘 [Storybook](https://ilemarandrade.github.io/card-checkout/)             | Los componentes de la interfaz, uno por uno (se activa con el primer despliegue del workflow `storybook`). |
| 🎨 [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997)      | Tokens, átomos y estados, diseñados con Claude.                                                            |
| 🖼️ [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi)             | Las 5 pantallas en 320, 375 y escritorio, diseñadas con Claude.                                            |
| 🧭 [Cómo probar](#-cómo-probar)                                            | Pasos, tarjetas del sandbox y datos de ejemplo.                                                            |

> ✅ **Estado:** las etapas S0 a S4 están entregadas y desplegadas; S5 (calidad y entrega) está en curso. El avance exacto está en [🗺️ Avance por etapa](#️-avance-por-etapa) (cuenta issues cerradas, y las issues se cierran al liberar a `main`, así que puede ir por detrás de lo desplegado) y este README se mantiene al día con cada issue (ver [🤖 Cómo se mantiene este README](#-cómo-se-mantiene-este-readme)).

## 📑 Contenido

- [✨ Qué destaca](#-qué-destaca)
- [📖 Descripción](#-descripción)
- [🎯 Mapa de la rúbrica](#-mapa-de-la-rúbrica)
- [🧰 Tecnologías](#-tecnologías)
- [🗺️ Avance por etapa](#️-avance-por-etapa)
- [🌐 URLs desplegadas](#-urls-desplegadas)
- [🧭 Cómo probar](#-cómo-probar)
- [📚 Swagger](#-swagger)
- [🔌 Endpoints](#-endpoints)
- [🏗️ Arquitectura](#️-arquitectura)
- [🗄️ Modelo de datos](#️-modelo-de-datos)
- [💳 Flujo de pago](#-flujo-de-pago)
- [🧭 Decisiones](#-decisiones)
- [🔄 Flujo de trabajo](#-flujo-de-trabajo)
- [🚀 Cómo correr en local](#-cómo-correr-en-local)
- [🧪 Cobertura](#-cobertura)
- [🔒 Seguridad](#-seguridad)
- [🤖 Uso de IA](#-uso-de-ia)

## ✨ Qué destaca

| Qué                          | Cómo se ve en el repo                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 🧱 **Arquitectura limpia**   | API hexagonal (puertos y adaptadores); el dominio no importa nada externo y ESLint lo hace cumplir.           |
| 🚂 **ROP**                   | Los casos de uso devuelven `Result<T, E>` y no lanzan excepciones.                                            |
| 🧪 **Pruebas primero**       | TDD y umbral de cobertura de 85 % en Jest, comprobado en cada PR.                                             |
| 🪜 **Historial legible**     | Una issue → una rama → un PR a `qa` con `Closes #n` y merge commit; `qa` se libera a `main`.                  |
| 🛡️ **Guardián de contenido** | Hooks, CI y un workflow programado impiden que se filtren datos protegidos; falla cerrado y no los imprime.   |
| 🤖 **Agentes con puertas**   | Agentes por área (api, web, infra), revisión de código antes de cada PR y flujo idéntico en local y nocturno. |
| 📄 **Docs que no mienten**   | Cobertura, endpoints, modelo de datos y avance se generan; el CI falla si el README se desfasa.               |

## 📖 Descripción

SPA móvil (React + Redux) y API (NestJS, hexagonal + ROP) que cobran un producto con tarjeta en el sandbox de un proveedor de pagos. El flujo tiene cinco pantallas: **producto → tarjeta y entrega → resumen → resultado → producto con el stock actualizado**.

- 📱 Mobile first, desde 320 px (referencia iPhone SE, 375×667).
- 💰 Montos en **centavos COP** (`number` entero).
- 🔐 El número de tarjeta y el CVC nunca llegan a la API ni a `localStorage`.
- 🧾 Respuestas HTTP con un sobre único `{ status, meta, code, message, data }`: ver [convenciones de la API](docs/api/conventions.md).

Documentos de diseño: [diseño general](docs/superpowers/specs/2026-12-15-card-checkout-design.md) · [plan](docs/superpowers/plans/2026-12-15-card-checkout.md) · [README automatizado](docs/superpowers/specs/2026-12-16-readme-automation-design.md).

### 🗂️ Mapa del monorepo

```text
apps/api      API NestJS (hexagonal + ROP)
apps/web      SPA React + Redux (screaming + atómico)
infra/        AWS CDK
scripts/      content-guard, project-status, readme-sync
docs/         diseño, plan y ADRs
.claude/      agentes y skills
.github/      plantillas y workflows
```

## 🎯 Mapa de la rúbrica

Dónde se ve cada requisito de la prueba:

| Requisito                                    | Cómo se cumple                                                                        | Dónde verlo                                                                                                                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flujo de 5 pantallas                         | Producto → tarjeta y entrega → resumen → resultado → producto con stock actualizado   | [Flujo de pago](#-flujo-de-pago) · [Cómo probar](#-cómo-probar)                                                                                                                         |
| Tarjeta validada y marca (VISA y Mastercard) | Luhn, vencimiento, CVC y detección de marca en el modal                               | [Pantalla 2](#-pantalla-2-tarjeta-y-entrega)                                                                                                                                            |
| Stock, transacciones, clientes y entregas    | Cuatro modelos y sus endpoints                                                        | [Modelo de datos](#️-modelo-de-datos) · [Endpoints](#-endpoints)                                                                                                                         |
| Recuperar el progreso tras un refresh        | Estado en `localStorage` con lista blanca y reanudación del polling                   | [Pantalla 4](#-pantalla-4-resultado)                                                                                                                                                    |
| Redux (arquitectura Flux)                    | Redux Toolkit con slices por dominio y persistencia                                   | [Tecnologías](#-tecnologías) · [`apps/web/CLAUDE.md`](apps/web/CLAUDE.md)                                                                                                               |
| Arquitectura hexagonal y ROP                 | Dominio sin dependencias externas y casos de uso que devuelven `Result`               | [Arquitectura](#️-arquitectura) · [ADR 0005](docs/adr/0005-result-type-for-rop.md)                                                                                                       |
| Datos sensibles                              | El número y el CVC solo van al proveedor; la API recibe un token                      | [ADR 0003](docs/adr/0003-card-tokenization-in-browser.md) · [Seguridad](#-seguridad)                                                                                                    |
| Swagger público y modelo de datos            | `/api/docs` en cada ambiente y tablas generadas desde el esquema                      | [URLs desplegadas](#-urls-desplegadas) · [Modelo de datos](#️-modelo-de-datos)                                                                                                           |
| Pruebas con más de 80 % de cobertura         | Jest en API y web con umbral de 85 % en el CI                                         | [Cobertura](#-cobertura)                                                                                                                                                                |
| Desplegado en la nube                        | Producción en AWS (CloudFront, S3, ECS Fargate, ALB y RDS); QA fuera de AWS           | [URLs desplegadas](#-urls-desplegadas) · [ADR 0002](docs/adr/0002-cloudfront-in-front-of-alb.md) · [ADR 0006](docs/adr/0006-qa-environment-off-aws.md)                                  |
| HTTPS y cabeceras de seguridad               | HTTPS en CloudFront con HSTS, CSP, `X-Frame-Options`; Helmet y _throttling_ en la API | [Seguridad](#-seguridad)                                                                                                                                                                |
| Móvil primero y responsivo                   | Desde 320 px (referencia iPhone SE) con flexbox y grid                                | [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi) · [Storybook](https://ilemarandrade.github.io/card-checkout/) (se activa con el primer despliegue del workflow `storybook`) |
| Ramas y PR por funcionalidad, uso de IA      | Una issue → una rama → un PR; agentes con revisión                                    | [Flujo de trabajo](#-flujo-de-trabajo) · [Uso de IA](#-uso-de-ia)                                                                                                                       |

## 🧰 Tecnologías

⭐ marca lo que pide la prueba.

| Herramienta                             | Versión         | Para qué                                                        |
| --------------------------------------- | --------------- | --------------------------------------------------------------- |
| ⭐ React                                | 18.3.1          | La SPA (con React Router 6.30.6)                                |
| ⭐ Redux Toolkit                        | 2.16.0          | Estado y persistencia del checkout (con `react-redux` 9.3.1)    |
| Vite                                    | 5.4.21          | Servidor de desarrollo y build de la web                        |
| Tailwind CSS                            | 4.3.5           | Estilos con los tokens del tema                                 |
| React Hook Form + Zod                   | 7.93.0 · 4.6.7  | Formularios y validación                                        |
| ⭐ NestJS                               | 10.4.22         | La API (hexagonal + ROP)                                        |
| Prisma                                  | 5.22.0          | ORM y migraciones                                               |
| ⭐ PostgreSQL                           | 16              | Base de datos (RDS en producción)                               |
| Helmet y `@nestjs/throttler`            | 8.3.1 · 6.8.0   | Cabeceras y límite de peticiones                                |
| ⭐ Jest                                 | 29.7.0          | Pruebas de API, web e infraestructura                           |
| Storybook                               | 8.6.19          | Documentación viva de los componentes                           |
| ⭐ AWS CDK                              | 2.279.0         | Infraestructura como código                                     |
| ⭐ TypeScript, Node y pnpm              | 5.9.3 · 22 · 10 | Lenguaje y herramientas                                         |
| ⭐ API del proveedor de pagos (sandbox) | —               | Tokenización y cobro de prueba                                  |
| ⭐ Asistente de IA (Claude)             | —               | Implementación, revisión y diseño: ver [Uso de IA](#-uso-de-ia) |

## 🗺️ Avance por etapa

<!-- gen:progress -->

**Avance general:** `████░░░░░░` 38/96 issues cerradas

| Etapa                               | Estado | Avance             |
| ----------------------------------- | :----: | ------------------ |
| S0 Fundación y despliegue esqueleto |   🔵   | `███████░░░` 29/41 |
| S1 Catálogo                         |   🔵   | `█░░░░░░░░░` 2/15  |
| S2 Datos de pago y entrega          |   🔵   | `███░░░░░░░` 4/14  |
| S3 Pago                             |   🔵   | `░░░░░░░░░░` 0/9   |
| S4 Resultado y conciliación         |   🔵   | `████░░░░░░` 3/7   |
| S5 Calidad y entrega                |   🔵   | `░░░░░░░░░░` 0/10  |

✅ completa · 🔵 en curso · 🚧 pendiente

<!-- /gen:progress -->

## 🌐 URLs desplegadas

| Ambiente      | Rama   | Web                                                                    | API                                                               | Swagger                                                                                                                                             |
| ------------- | ------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🧪 QA         | `qa`   | [card-checkout-web.pages.dev](https://card-checkout-web.pages.dev)     | [`/api/health`](https://card-checkout-web.pages.dev/api/health)   | [`/api/docs`](https://card-checkout-web.pages.dev/api/docs) · [`/api/docs-json`](https://card-checkout-web.pages.dev/api/docs-json)                 |
| 🚀 Producción | `main` | [d1suu2n3xh3ib4.cloudfront.net](https://d1suu2n3xh3ib4.cloudfront.net) | [`/api/health`](https://d1suu2n3xh3ib4.cloudfront.net/api/health) | [`/api/docs`](https://d1suu2n3xh3ib4.cloudfront.net/api/docs) · [`/api/docs-json`](https://d1suu2n3xh3ib4.cloudfront.net/api/docs-json)             |
| 📘 Storybook  | `main` | 🚧 se publica con S5-4                                                 | —                                                                 | [ilemarandrade.github.io/card-checkout](https://ilemarandrade.github.io/card-checkout/) (activo tras el primer despliegue del workflow `storybook`) |

QA corre fuera de AWS para no pagar un segundo ambiente ([ADR 0006](docs/adr/0006-qa-environment-off-aws.md)); producción va en AWS (S3 + CloudFront, ECS Fargate, ALB y RDS PostgreSQL 16).

> ⏱️ QA despierta en unos segundos en la primera visita: la API duerme sin tráfico y la primera petición tarda más.

## 🧭 Cómo probar

1. En la pantalla de productos, elige la cantidad y pulsa **Pagar con tarjeta de crédito**.
2. En el modal (**Paso 1 de 2**) llena la tarjeta y los datos de entrega, acepta los términos y pulsa **Continuar al resumen**.
3. En el resumen (**Paso 2 de 2**) revisa tarifa base, envío y total. Pulsa **Pagar $ …** (o **Editar datos** para volver al modal).
4. Espera el resultado: **¡Pago aprobado!**, **Pago rechazado** o **Pago en verificación**.
5. Pulsa **Volver al producto**: el stock se recarga y, si el pago fue aprobado, aparece un aviso.

**Tarjetas del sandbox**

| Número                | Resultado    |
| --------------------- | ------------ |
| `4242 4242 4242 4242` | ✅ Aprobada  |
| `4111 1111 1111 1111` | ❌ Rechazada |

Vencimiento futuro (por ejemplo `12/30`) y cualquier CVC de 3 dígitos.

**Datos de ejemplo:** nombre `Ana Pérez`, email `ana@example.com`, celular `3001234567` (10 dígitos, empieza por 3), dirección `Calle 10 # 20-30`, ciudad `Bogotá`, departamento `Cundinamarca`.

**Qué mirar**

- El stock baja tras una compra aprobada.
- Refrescar en cualquier paso no pierde el progreso.
- En DevTools → Application → `localStorage`, la clave `cc:checkout:v1` nunca guarda el número ni el CVC.

Para probar la API directamente, usa Swagger (`/api/docs`); `POST /api/transactions` exige el header `Idempotency-Key` (un UUID v4 por intento).

### 🎨 Diseño de la interfaz

La interfaz se diseñó con Claude y se implementó fiel a ese diseño: [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997) (tokens, átomos y estados), [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi) (las 5 pantallas en 320, 375 y escritorio), [`docs/design/design-system.md`](docs/design/design-system.md) y el [Storybook](https://ilemarandrade.github.io/card-checkout/).

## 📚 Swagger

La documentación interactiva de la API está en `/api/docs` (JSON en `/api/docs-json`). Cada operación declara sus respuestas con el sobre y un ejemplo por caso.

El documento OpenAPI versionado está en [`docs/api/openapi.json`](docs/api/openapi.json); se regenera con `pnpm --filter api openapi:export` y el CI falla si está desfasado.

### 🧾 Sobre de respuesta

Toda respuesta, de éxito o de error (incluidos `/api/health`, las rutas inexistentes, el 429 y el 500), es JSON con este cuerpo:

```json
{
  "status": 200,
  "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" },
  "code": "OK",
  "message": "Solicitud ejecutada correctamente.",
  "data": { "status": "ok" }
}
```

- El cliente decide con `status` y `code`; `message` está en español y es solo para mostrar. Las listas paginadas agregan `meta.pagination`.
- **`traceId`:** si la petición trae `X-Trace-Id` con un UUID válido se respeta; si no, la API genera uno. Viaja en el header `X-Trace-Id`, en `meta.traceId` y en cada línea de log de esa petición.
- **Logs:** una línea JSON por evento (`level`, `time`, `traceId`, `message`) y una por petición (`method`, `path` sin query, `status`, `durationMs`). Nunca incluyen cuerpos, datos personales ni datos de tarjeta; el stack solo aparece en el log de un 500.
- **Seguridad:** Helmet, CORS cerrado a `CORS_ORIGIN`, 60 peticiones por minuto por IP y `trust proxy` con `TRUST_PROXY_HOPS` saltos (1 por defecto).

Catálogo de códigos y reglas completas: [convenciones de la API](docs/api/conventions.md).

## 🔌 Endpoints

El catálogo se expone en tres endpoints de lectura (documentados en `/api/docs`, tags `Products` y `Stock`):

| Método | Ruta                      | Descripción                                           |
| ------ | ------------------------- | ----------------------------------------------------- |
| `GET`  | `/api/products`           | Lista paginada del catálogo, ordenada por nombre.     |
| `GET`  | `/api/products/:id`       | Un producto (`id` UUID; inválido → 400 `VALIDATION`). |
| `GET`  | `/api/products/:id/stock` | Unidades disponibles (`productId`, `available`).      |

- **Paginación:** `?page=` (≥ 1, por defecto 1) y `?limit=` (1 a 50, por defecto 10). La respuesta trae `meta.pagination` con `page`, `limit`, `total`, `totalPages` y `hasNext`. Una página más allá del final responde 200 con `data: []`.
- Un producto inexistente responde 404 `PRODUCT_NOT_FOUND`.

Lectura de cliente y entrega (tags `Customers` y `Deliveries`):

| Método | Ruta                  | Descripción                                                                                   |
| ------ | --------------------- | --------------------------------------------------------------------------------------------- |
| `GET`  | `/api/customers/:id`  | Cliente con el correo enmascarado (`a**@mail.com`) y `phoneLast4`; nunca el celular completo. |
| `GET`  | `/api/deliveries/:id` | Entrega con `transactionId`, dirección, ciudad, departamento y `status`.                      |

Un id inexistente responde 404 `CUSTOMER_NOT_FOUND` o `DELIVERY_NOT_FOUND`; un id que no es UUID, 400 `VALIDATION`.

### Configuración del pago

`GET /api/checkout/config` (tag `Checkout`) entrega lo que la pantalla 2 necesita antes de mostrar los términos: `baseFeeInCents` y `deliveryFeeInCents` (centavos COP), `currency: 'COP'` y `acceptance` con `acceptanceToken`, `acceptancePermalink`, `personalDataAuthToken` y `personalDataPermalink`, obtenidos del proveedor de pagos en cada petición (sin caché). Si el proveedor falla responde 502 `PAYMENT_PROVIDER_UNAVAILABLE` con `data: null`; los detalles internos solo van a los logs.

**Cobro con tarjeta: `POST /api/transactions`**

Recibe el producto, la cantidad, los datos del cliente y de la entrega, y los tokens del proveedor de pagos. La API nunca recibe el número de tarjeta ni el CVC: un campo extra como `cardNumber` o `cvc` responde 400 `VALIDATION`.

- **Header obligatorio:** `Idempotency-Key` (UUID v4 por intento). Si falta o es inválido → 400.
- **201** `CREATED` con la transacción en `PENDING`; **200** si es una repetición con la misma key y el mismo cuerpo (no cobra de nuevo).
- **Errores:** 404 `PRODUCT_NOT_FOUND`, 409 `OUT_OF_STOCK` (con `data.available`) o `IDEMPOTENCY_CONFLICT` (misma key, otro cuerpo), 422 `PAYMENT_REJECTED` y 502 `PAYMENT_PROVIDER_UNAVAILABLE` (ambos con `data.transactionId`).
- **Límite:** 10 peticiones por minuto por IP; la 11.ª responde 429 con `Retry-After`.

**Estado de una transacción: `GET /api/transactions/:id`**

Es lo que consulta el polling de la web. Si la transacción sigue `PENDING`, la API consulta al proveedor de pagos y, si ya hay un estado final, lo aplica (entrega y stock) una sola vez aunque se consulte varias veces. Si el proveedor no responde, devuelve `PENDING` sin tocar el stock.

- **200** `OK` con la transacción; **400** `VALIDATION` si el id no es un UUID; **404** `TRANSACTION_NOT_FOUND`.

<!-- gen:endpoints -->

| Método | Ruta                       | Resumen                                  |
| ------ | -------------------------- | ---------------------------------------- |
| `GET`  | `/api/checkout/config`     | Consulta la configuración del pago       |
| `GET`  | `/api/customers/{id}`      | Consulta un cliente                      |
| `GET`  | `/api/deliveries/{id}`     | Consulta una entrega                     |
| `GET`  | `/api/health`              | Estado del servicio                      |
| `GET`  | `/api/products`            | Lista el catálogo                        |
| `GET`  | `/api/products/{id}`       | Consulta un producto                     |
| `GET`  | `/api/products/{id}/stock` | Consulta el stock de un producto         |
| `POST` | `/api/transactions`        | Crea una transacción y cobra con tarjeta |
| `GET`  | `/api/transactions/{id}`   | Consulta el estado de una transacción    |

<!-- /gen:endpoints -->

## 🏗️ Arquitectura

La API sigue puertos y adaptadores: las flechas siempre apuntan hacia adentro.

```mermaid
flowchart LR
  subgraph interfaces["interfaces"]
    HTTP["Controladores + DTOs + Swagger"]
  end
  subgraph application["application"]
    UC["Casos de uso (Result)"]
  end
  subgraph domain["domain (puro)"]
    ENT["Entidades, value objects, puertos"]
  end
  subgraph infrastructure["infrastructure"]
    DB["Prisma + PostgreSQL"]
    PSP["Cliente del proveedor de pagos"]
  end
  HTTP --> UC --> ENT
  DB -. implementa .-> ENT
  PSP -. implementa .-> ENT
```

| Capa             | Puede importar          | Nunca importa                             |
| ---------------- | ----------------------- | ----------------------------------------- |
| `domain`         | nada externo            | Nest, Prisma, infraestructura, interfaces |
| `application`    | `domain`                | todo lo demás                             |
| `infrastructure` | `domain`, `application` | `interfaces`                              |
| `interfaces`     | `domain`, `application` | `infrastructure`                          |

Cada funcionalidad de la API tiene su carpeta en `apps/api/src/` (`product`, `checkout`, `payment`, `transaction`, `customer`, `delivery` y `shared`) y dentro lleva las capas del diagrama; no todas tienen las cuatro (`checkout` solo `application` e `interfaces`, `payment` solo `domain` e `infrastructure`). El front sigue el mismo criterio en `apps/web/src/` con `catalog`, `checkout`, `transaction`, `shared` y `app` (store, rutas y persistencia).

Reglas completas: [`apps/api/CLAUDE.md`](apps/api/CLAUDE.md) y [`apps/web/CLAUDE.md`](apps/web/CLAUDE.md). El despliegue en AWS (CloudFront → ALB → ECS Fargate → RDS) y sus decisiones están en el [ADR 0002](docs/adr/0002-cloudfront-in-front-of-alb.md).

## 🗄️ Modelo de datos

<!-- gen:er -->

`PK` llave primaria · `FK` llave foránea (la columna **Referencia** dice a qué tabla y columna apunta) · `UK` única.

#### Product

| Columna        | Tipo         | Nulo | Clave | Por defecto | Referencia |
| -------------- | ------------ | ---- | ----- | ----------- | ---------- |
| `id`           | uuid         | no   | PK    | `uuid()`    |            |
| `name`         | varchar(120) | no   |       |             |            |
| `description`  | text         | no   |       |             |            |
| `priceInCents` | integer      | no   |       |             |            |
| `currency`     | char(3)      | no   |       | `COP`       |            |
| `stock`        | integer      | no   |       |             |            |
| `imageUrl`     | text         | no   |       |             |            |
| `createdAt`    | timestamp(3) | no   |       | `now()`     |            |
| `updatedAt`    | timestamp(3) | no   |       |             |            |

#### Customer

| Columna     | Tipo         | Nulo | Clave | Por defecto | Referencia |
| ----------- | ------------ | ---- | ----- | ----------- | ---------- |
| `id`        | uuid         | no   | PK    | `uuid()`    |            |
| `fullName`  | text         | no   |       |             |            |
| `email`     | text         | no   | UK    |             |            |
| `phone`     | varchar(10)  | no   |       |             |            |
| `createdAt` | timestamp(3) | no   |       | `now()`     |            |
| `updatedAt` | timestamp(3) | no   |       |             |            |

#### Transaction

| Columna                 | Tipo                   | Nulo | Clave | Por defecto | Referencia    |
| ----------------------- | ---------------------- | ---- | ----- | ----------- | ------------- |
| `id`                    | uuid                   | no   | PK    | `uuid()`    |               |
| `reference`             | text                   | no   | UK    |             |               |
| `productId`             | uuid                   | no   | FK    |             | → Product.id  |
| `customerId`            | uuid                   | no   | FK    |             | → Customer.id |
| `quantity`              | integer                | no   |       |             |               |
| `productAmountInCents`  | integer                | no   |       |             |               |
| `baseFeeInCents`        | integer                | no   |       |             |               |
| `deliveryFeeInCents`    | integer                | no   |       |             |               |
| `totalInCents`          | integer                | no   |       |             |               |
| `installments`          | integer                | no   |       |             |               |
| `status`                | enum TransactionStatus | no   |       | `PENDING`   |               |
| `providerTransactionId` | text                   | sí   |       |             |               |
| `cardBrand`             | enum CardBrand         | no   |       |             |               |
| `cardLast4`             | char(4)                | no   |       |             |               |
| `idempotencyKey`        | text                   | no   | UK    |             |               |
| `requestHash`           | text                   | no   |       |             |               |
| `createdAt`             | timestamp(3)           | no   |       | `now()`     |               |
| `updatedAt`             | timestamp(3)           | no   |       |             |               |

Índices:

- `@@index([status, createdAt])`

#### Delivery

| Columna         | Tipo                | Nulo | Clave  | Por defecto | Referencia       |
| --------------- | ------------------- | ---- | ------ | ----------- | ---------------- |
| `id`            | uuid                | no   | PK     | `uuid()`    |                  |
| `transactionId` | uuid                | no   | FK, UK |             | → Transaction.id |
| `customerId`    | uuid                | no   | FK     |             | → Customer.id    |
| `addressLine`   | text                | no   |        |             |                  |
| `city`          | text                | no   |        |             |                  |
| `region`        | text                | no   |        |             |                  |
| `status`        | enum DeliveryStatus | no   |        | `PENDING`   |                  |
| `createdAt`     | timestamp(3)        | no   |        | `now()`     |                  |
| `updatedAt`     | timestamp(3)        | no   |        |             |                  |

#### Enums

| Enum                | Valores                                              |
| ------------------- | ---------------------------------------------------- |
| `TransactionStatus` | `PENDING`, `APPROVED`, `DECLINED`, `VOIDED`, `ERROR` |
| `CardBrand`         | `VISA`, `MASTERCARD`                                 |
| `DeliveryStatus`    | `PENDING`, `ASSIGNED`, `CANCELLED`                   |

<!-- /gen:er -->

## 💳 Flujo de pago

Así es el cobro de punta a punta:

```mermaid
sequenceDiagram
  actor U as Cliente
  participant W as SPA
  participant A as API
  participant P as Proveedor de pagos
  U->>W: Elige producto y escribe tarjeta y entrega
  W->>P: Tokeniza la tarjeta (nunca pasa por la API)
  W->>A: POST /transactions (token, producto, entrega)
  A->>A: Reserva el stock de forma atómica
  A->>P: Crea la transacción (con firma de integridad)
  P-->>A: PENDING / APPROVED / DECLINED
  A-->>W: Estado de la transacción
  W->>A: Consulta el estado hasta que se resuelva
  A-->>W: Resultado final (y stock actualizado)
```

### 🛍️ Pantalla 1: productos

La ruta `/` lista el catálogo real de la API en un grid (1 columna en móvil, 2 desde `tablet`). Muestra el stock de cada producto ("10 disponibles", "Últimas 2 unidades", "Agotado"), pagina con "Ver más productos" y trae estados de carga, error con "Reintentar" y lista vacía. El botón "Pagar con tarjeta de crédito" abre el modal de tarjeta y entrega (pantalla 2). Las 20 imágenes del seed viven en `apps/web/public/images/products/` (1x y 2x en WebP, menos de 200 KB cada una) y son de relleno; sus fuentes están en `SOURCES.md`.

### 💳 Pantalla 2: tarjeta y entrega

"Pagar con tarjeta de crédito" abre un modal desde abajo, "Paso 1 de 2 · Pago y entrega". Pide número (con el logo VISA o Mastercard y validación Luhn), nombre en la tarjeta, vencimiento `MM/AA`, CVC, cuotas (1, 3, 6 o 12), y nombre, correo, celular, dirección, ciudad y departamento. Antes de seguir hay que aceptar los términos y el tratamiento de datos, con los enlaces que entrega el proveedor de pagos. Los errores salen junto a cada campo ("Revisa el número de la tarjeta.", "La tarjeta está vencida.").

Al pulsar "Continuar al resumen" ("Validando tarjeta…" mientras espera), el navegador tokeniza la tarjeta directamente con el proveedor de pagos ([ADR 0003](docs/adr/0003-card-tokenization-in-browser.md)). Si falla, aparece "No pudimos validar tu tarjeta." y el botón pasa a "Reintentar". En `localStorage` (clave `cc:checkout:v1`) solo se guardan el token, la marca, los últimos 4 dígitos y los datos de entrega; el número, el CVC y el vencimiento nunca se guardan ni llegan a la API.

### 🧾 Pantalla 3: resumen

Un panel sobre el producto atenuado, "Paso 2 de 2 · Resumen", con el detalle del pago: producto × cantidad, tarifa base ($ 3.000), tarifa de envío ($ 10.000) y total. Muestra la tarjeta (•••• y los últimos 4) y la dirección, cada una con "Editar datos", que vuelve al modal sin perder lo escrito. El botón "Pagar $ …" cambia a "Procesando pago…" mientras se crea la transacción.

El pago es idempotente: cada intento lleva un `Idempotency-Key` (UUID) que se conserva ante errores reintentables, así que un reintento nunca cobra dos veces. Si el stock se acabó, vuelve al producto con el aviso "No hay stock suficiente".

### ✅ Pantalla 4: resultado

Consulta el estado cada 2 s, hasta 60 s ("Estamos confirmando tu pago"). Según el estado final muestra:

- **Aprobado:** "¡Pago aprobado!", con referencia, monto y fecha.
- **Rechazado o anulado:** "Pago rechazado" con el motivo, y las opciones "Volver al producto" y "Usar otra tarjeta".
- **Error:** "No pudimos procesar el pago".
- **Pendiente tras 60 s:** "Pago en verificación", con la referencia para consultarla después; el conciliador del backend lo resuelve ([ADR 0004](docs/adr/0004-reconciliation-instead-of-webhook.md)).

Si se refresca la página con el pago `PENDING`, la consulta se reanuda desde el id guardado.

### 🔁 Pantalla 5: vuelta al producto

"Volver al producto" vacía el checkout, recarga la primera página del catálogo para mostrar el stock actualizado y, si el pago fue aprobado, muestra el aviso "Compra confirmada. El stock ya se actualizó."

### 📦 Reserva de stock

El stock se **reserva** al crear la transacción con una sola sentencia atómica (`UPDATE … WHERE stock >= q`) y se devuelve si el pago termina rechazado, anulado o con error. Cumple "actualizar el stock al completar el pago" y evita vender dos veces la última unidad. Detalle en el [ADR 0001](docs/adr/0001-stock-reservation.md).

## 🧭 Decisiones

Decisiones de arquitectura (cada ADR tiene contexto, decisión, alternativas y consecuencias):

- [ADR 0001](docs/adr/0001-stock-reservation.md): el stock se reserva al crear la transacción y se libera si el pago falla.
- [ADR 0002](docs/adr/0002-cloudfront-in-front-of-alb.md): CloudFront delante del ALB, con HTTPS sin dominio y un solo origen.
- [ADR 0003](docs/adr/0003-card-tokenization-in-browser.md): la tarjeta se tokeniza en el navegador; la API solo recibe el token.
- [ADR 0004](docs/adr/0004-reconciliation-instead-of-webhook.md): polling y conciliador cada 5 min en vez de webhook.
- [ADR 0005](docs/adr/0005-result-type-for-rop.md): tipo `Result` propio para la programación orientada a rieles.
- [ADR 0006](docs/adr/0006-qa-environment-off-aws.md): QA fuera de AWS por costo mínimo, con el mismo Dockerfile y Postgres.

Otros documentos:

| Documento                                                                                                            | Dónde                                                               |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Diseño completo, rúbrica y alcance                                                                                   | [Diseño](docs/superpowers/specs/2026-12-15-card-checkout-design.md) |
| Plan por etapas y tareas                                                                                             | [Plan](docs/superpowers/plans/2026-12-15-card-checkout.md)          |
| Stack: Node 22, pnpm 10, NestJS 10, Prisma 5, PostgreSQL 16, React 18, Vite 5, Redux Toolkit 2, Tailwind v4, Jest 29 | [`CLAUDE.md`](CLAUDE.md)                                            |

Versiones estables, fijadas exactas y sin mayores con menos de 12 meses.

## 🔄 Flujo de trabajo

Cada cambio sigue el mismo camino, en local y en el worker nocturno:

```mermaid
flowchart LR
  I[Issue] --> B[Rama type/n-slug desde qa]
  B --> T[Pruebas primero]
  T --> R[code-reviewer]
  R --> P[PR a qa con Closes n]
  P --> C[CI]
  C --> Q[Merge a qa y deploy-qa]
  Q --> M[Release a main y deploy]
```

- 🧑‍✈️ **Una issue por tarea:** sin issue no hay código, ni documentos ni configuración. El cuerpo de la issue es su contrato (alcance, criterios y herramienta decidida).
- 🌿 **Ramas y PR:** `<type>/<n>-<slug>` desde `qa`, un PR hacia `qa` con `Closes #n` y merge commit, sin squash. Después `qa` se libera a `main` con un PR `release: <fecha>`.
- 🪜 **Pilas de PR:** una issue que depende de otra sin fusionar se apila sobre su rama (profundidad máxima 5) y se enlaza en un Stack de GitHub.
- 📝 **Commits:** Conventional Commits en inglés con scope, validados por `commitlint` en el hook `commit-msg` de git.
- 🚦 **Puertas del CI:** lint, typecheck, pruebas con cobertura de 85 %, `content-guard`, `gitleaks` y política de ramas y de issue vinculada.
- 📋 **Tablero:** Todo → In Progress (PR abierto) → QA (desplegado en `qa`) → Done (release a `main`, la issue se cierra).

Detalle completo: [`CLAUDE.md`](CLAUDE.md) y la skill [`issue-workflow`](.claude/skills/issue-workflow/SKILL.md).

## 🚀 Cómo correr en local

**Requisitos:** Docker con Compose, y Node 22 + pnpm 10 si trabajas fuera de los contenedores.

```bash
cp .env.example .env   # completa los valores del proveedor de pagos
pnpm dev:docker        # db (Postgres 16), api (3000) y web (5173)
```

- 🔎 API: <http://localhost:3000/api/health> → sobre con `data: {"status":"ok"}`; Swagger en <http://localhost:3000/api/docs>
- 🖥️ Web: <http://localhost:5173>
- ⏹️ `pnpm dev:docker:down` detiene los servicios; `pnpm dev:docker:reset` además borra el volumen de la base.
- 🐳 Imagen igual a la de producción: `docker compose --profile prod-like up --build api-prod` (puerto 3001).

La API acepta `DATABASE_URL` o, si no existe, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` y `DB_SSL` (`false` desactiva SSL).

### 🧰 Sin Docker

```bash
pnpm install
pnpm --filter web dev   # solo la web, en http://localhost:5173
```

### 🗄️ Base de datos

```bash
pnpm --filter api run db:migrate   # aplica las migraciones de Prisma (DATABASE_URL)
pnpm --filter api run db:seed      # crea los 20 productos; nunca sobrescribe los existentes
pnpm --filter api run test:int     # pruebas de integración contra Postgres real
```

- 🌱 El seed solo crea: si cambias el stock de un producto, volver a correrlo no lo restablece.
- 🧪 `test:int` vacía la tabla `Product`: córrelo solo contra una base de pruebas.

### ✅ Calidad

```bash
pnpm lint          # ESLint
pnpm typecheck     # tsc en cada workspace
pnpm test:cov      # Jest con cobertura (umbral 85)
pnpm build
pnpm readme:check  # el README no está desfasado y tiene todas sus secciones
```

El despliegue no se hace a mano: al fusionar a `qa` corre `deploy-qa` y al fusionar a `main` corre `deploy` (AWS CDK), ambos en GitHub Actions. Las URLs resultantes están en [🌐 URLs desplegadas](#-urls-desplegadas).

En cada arranque del contenedor de la API corren las migraciones (`prisma migrate deploy`) y el seed; el seed solo crea, nunca sobrescribe datos existentes.

## 🧪 Cobertura

<!-- gen:coverage -->

| Workspace |     Líneas |      Ramas |  Funciones | Sentencias |
| --------- | ---------: | ---------: | ---------: | ---------: |
| API       | 99.15 % ✅ | 86.81 % ✅ | 97.81 % ✅ | 98.71 % ✅ |
| Web       |   100 % ✅ | 97.18 % ✅ |   100 % ✅ | 99.48 % ✅ |

Umbral mínimo: 85 %.

<!-- /gen:coverage -->

Archivos fuera de la cobertura (se leen de `collectCoverageFrom` en los `jest.config.ts`):

- **API:** `src/main.ts`, `src/cli/**` y los módulos de Nest (`src/**/*.module.ts`).
- **Web:** `src/main.tsx`, las stories (`src/**/*.stories.tsx`), los `index.ts` de reexportación (`src/**/index.ts`), `src/shared/lib/env/env.ts`, los archivos de tipos (`*.d.ts`) y los `*.spec.ts` y `*.d.ts` de `functions/`.

## 🔒 Seguridad

Lo que ya aplica hoy:

- 💳 **Tarjeta:** se tokeniza en el navegador con la llave pública; el número y el CVC no llegan a la API ni a `localStorage` ([ADR 0003](docs/adr/0003-card-tokenization-in-browser.md)).
- 🔐 **HTTPS y cabeceras:** CloudFront sirve la web y `/api/*` por HTTPS con HSTS, CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
- 🛡️ **API:** Helmet y _throttling_ (60 peticiones por minuto), validación de entrada con Zod y `Idempotency-Key` en el pago.
- 🔑 **Secretos:** ninguno en el repo; `.env.example` solo trae nombres con valores vacíos, y en la nube viven en variables de entorno y en AWS Secrets Manager.
- 🕵️ **Fugas:** `gitleaks` en el CI y el guardián de contenido (`content-guard`) en hooks de git, en el CI y en un workflow programado. Si no hay lista de términos, falla cerrado y nunca imprime lo que encontró.

> ⚠️ **Limitación conocida:** el tramo CloudFront → ALB va por HTTP porque no hay dominio para emitir el certificado. El ALB solo acepta tráfico de la _prefix list_ de CloudFront más un header secreto.

## 🤖 Uso de IA

El desarrollo se hace con agentes de IA, pero con reglas que se pueden auditar:

- 🧑‍✈️ **Una issue por tarea**: el cuerpo de cada issue es su plan (alcance, criterios y herramienta decidida). Sin issue no hay código.
- 🧩 **Agentes por área** (`api-builder`, `web-builder`, `infra-builder`) y un `code-reviewer` de solo lectura antes de cada PR.
- 🔁 **Mismo flujo en local y de noche**: la skill [`issue-workflow`](.claude/skills/issue-workflow/SKILL.md) define puertas, rama, TDD, revisión y PR.
- 🌙 **Worker nocturno:** `claude-ops` toma las issues marcadas `claude:ready` y las trabaja con el mismo flujo; las que llevan `[manual]` nunca se tocan.
- 🎨 **Diseño con Claude:** el [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997) y las [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi) se hicieron como artifacts, y la interfaz se implementó fiel a ellos.
- 🔎 **Evidencia verificable:** cada PR lleva un `## Progreso` con una casilla por criterio de aceptación y cada commit de la IA lleva su coautoría.
- 🧪 **La IA no se califica sola**: el CI y la Definición de terminado (pruebas, lint, typecheck, cobertura, content-guard y README) deciden.

### 🤖 Cómo se mantiene este README

- ✍️ La **narrativa** la actualiza quien implementa cada issue cuando cambia algo visible.
- 🔢 Los **datos** (avance, cobertura, endpoints y modelo ER) se generan entre marcadores `<!-- gen:... -->` con `pnpm readme:sync`. Si un merge deja conflictos dentro de esos bloques, `pnpm readme:resolve` los resuelve y se regeneran con `pnpm readme:sync`.
- 🚦 `pnpm readme:check` corre en el CI: falla si un bloque está desfasado o si falta una sección obligatoria. Solo el avance por etapa queda fuera del chequeo, porque depende del estado de GitHub.
