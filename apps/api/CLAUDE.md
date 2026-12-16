# apps/api

Reglas del backend. Complementan el `CLAUDE.md` raíz.

## Capas hexagonales

```
src/
  domain/          entidades, value objects, errores, puertos (puro)
  application/     casos de uso
  infrastructure/  Prisma, cliente HTTP del proveedor, config
  interfaces/      controladores, DTOs, filtros, Swagger
```

**Regla de imports**

- `domain/` no importa `@nestjs/*`, `@prisma/*`, `infrastructure/` ni `interfaces/`.
- `application/` solo importa `domain/`.
- `infrastructure/` e `interfaces/` dependen hacia adentro, nunca entre sí.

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

- Las excepciones HTTP viven solo en `interfaces/`, mediante el mapeo a Problem Details (`toProblem`, tarea 12). Sin stack traces en respuestas.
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

Cobertura mínima 85 % (lines, statements, functions, branches).
