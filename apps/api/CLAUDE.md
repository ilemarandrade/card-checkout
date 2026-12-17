# apps/api

Reglas del backend. Complementan el `CLAUDE.md` raíz.

## Estructura: una carpeta por funcionalidad, capas hexagonales dentro

```
src/
  product/                    una funcionalidad (luego: transaction, customer, delivery…)
    domain/                   entidades, value objects, errores, puertos (puro)
    application/              casos de uso (clases planas, sin decoradores de Nest)
    infrastructure/           adaptadores: Prisma, cliente HTTP del proveedor
    interfaces/               controladores, DTOs, Swagger
    product.module.ts         módulo de Nest: cablea puertos, casos de uso y controladores
  shared/                     lo que usan varias funcionalidades, con las mismas capas
    domain/                   Result, DomainError, Money
    infrastructure/           config (parseEnv, ConfigModule), Prisma (PersistenceModule), observabilidad
    interfaces/http/          sobre de respuesta, filtros, logging, Swagger, validación, health
  cli/                        tooling (seed, print-database-url); sin capas
  app.module.ts               solo importa módulos; ThrottlerGuard global
  main.ts
```

**Regla de imports** (la hace cumplir `import/no-restricted-paths` en `eslint.config.mjs`; las zonas se generan a partir de las carpetas de `src/`)

- `domain/` no importa `@nestjs/*`, `@prisma/*`, `application/`, `infrastructure/` ni `interfaces/`.
- `application/` solo importa `domain/` (propio o de `shared/`); sin `@nestjs/*` ni `@prisma/*`.
- `infrastructure/` e `interfaces/` dependen hacia adentro, nunca entre sí (convención de revisión: ESLint aún no la comprueba).
- **Entre funcionalidades:** una funcionalidad solo usa de otra su `domain/` o un puerto que su módulo exporta. Nunca su `application/`, `infrastructure/` ni `interfaces/`.
- `shared/` no importa de ninguna funcionalidad.

**Módulos de Nest**

- Un módulo por funcionalidad (`<feature>/<feature>.module.ts`) en la raíz de la funcionalidad; es código de framework y no lo importa ninguna capa interna.
- Los casos de uso son clases planas: el módulo los construye con `useFactory` e `inject`. Los puertos se inyectan con un token `Symbol` que vive junto al puerto en `domain/` (p. ej. `PRODUCT_REPOSITORY`).
- Un módulo exporta **puertos**, nunca adaptadores. Otra funcionalidad que necesite leer productos importa `ProductModule` y pide `PRODUCT_REPOSITORY`.
- `AppModule` solo importa módulos y declara los providers globales.

**Cómo añadir un caso de uso:** puerto en `<feature>/domain/` si hace falta, clase en `<feature>/application/` con su spec y un fake en memoria, `useFactory` en el módulo y, si es HTTP, método en el controlador de `<feature>/interfaces/`.

**Cómo añadir una funcionalidad:** carpeta `src/<feature>/` con las cuatro capas que necesite y su módulo, importado en `AppModule`. Las zonas de ESLint la recogen solas al existir la carpeta.

## ROP

Los casos de uso devuelven `Result` y no lanzan: `execute(...): Promise<Result<Out, DomainError>>`. **Sin `throw` en `domain/` ni en `application/`.**

```ts
async execute(input: In): Promise<Result<Out, DomainError>> {
  const product = await this.products.findById(input.productId);
  if (!product) return err(new ProductNotFound(input.productId));
  return ok(toOut(product));
}
```

## HTTP

- **Lectura obligatoria antes de tocar HTTP: [`docs/api/conventions.md`](../../docs/api/conventions.md)** (sobre de respuesta, catálogo de `code`, camelCase, mensajes en español, fechas, `null`, paginación, `traceId`, logs y seguridad). Aplica aunque la issue no lo mencione.
- Las excepciones HTTP viven solo en `interfaces/`, mediante el mapeo de `DomainError` al sobre (`toHttpError`). Sin stack traces en respuestas.
- Un `code` nuevo se agrega al catálogo de `docs/api/conventions.md` en la misma issue.
- DTOs con `class-validator` y `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Swagger en todos los endpoints, con todas sus respuestas y ejemplos.
- Sin `any`.
- Sin configuración escrita en el código: todo por `parseEnv` / `APP_CONFIG`.

## Cómo probar cada capa

| Capa                     | Cómo                                               |
| ------------------------ | -------------------------------------------------- |
| `domain/`                | Pruebas unitarias puras                            |
| `application/`           | Casos de uso con _fakes_ en memoria de los puertos |
| `infrastructure/` (HTTP) | Adaptadores con HTTP simulado                      |
| `interfaces/`            | `@nestjs/testing` + supertest                      |

El cableado de los módulos lo cubre `test/http/app.module.spec.ts`: `AppModule` real con Prisma y el repositorio sustituidos por fakes; al añadir una funcionalidad, una prueba que la sirva por HTTP ahí.

Cobertura mínima 85 % (lines, statements, functions, branches).
