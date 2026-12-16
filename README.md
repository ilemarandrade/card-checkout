# Card Checkout

## Descripción

SPA móvil y API que cobran un producto con tarjeta en el sandbox de un proveedor de pagos. Diseño y plan en `docs/superpowers/`.

## URLs desplegadas

🚧 Próximamente · Etapa S0 (despliegue esqueleto)

## Swagger

🚧 Próximamente · Etapa S1

## Endpoints

<!-- gen:endpoints -->

🚧 Próximamente · Etapa S1

<!-- /gen:endpoints -->

## Arquitectura

🚧 Próximamente · Etapa S1

## Modelo de datos

<!-- gen:er -->

🚧 Próximamente · Etapa S1

<!-- /gen:er -->

## Flujo de pago

🚧 Próximamente · Etapa S3

## Decisiones

El diseño y el plan viven en `docs/superpowers/`. 🚧 Los ADRs llegan con cada etapa.

## Cómo correr en local

Requisitos: Docker con Compose, y Node 22 + pnpm 10 si trabajas fuera de los contenedores.

```
cp .env.example .env   # completa los valores del proveedor de pagos
pnpm dev:docker        # db (Postgres 16), api (3000) y web (5173)
```

- API: <http://localhost:3000/api/health> → `{"status":"ok"}`
- Web: <http://localhost:5173>
- `pnpm dev:docker:down` detiene los servicios; `pnpm dev:docker:reset` además borra el volumen de la base.
- Imagen igual a la de producción: `docker compose --profile prod-like up --build api-prod` (puerto 3001).

La API acepta `DATABASE_URL` o, si no existe, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` y `DB_SSL` (`false` desactiva SSL).

## Cobertura

<!-- gen:coverage -->

| Workspace |   Líneas |    Ramas | Funciones | Sentencias |
| --------- | -------: | -------: | --------: | ---------: |
| API       | 100 % ✅ | 100 % ✅ |  100 % ✅ |   100 % ✅ |
| Web       | 100 % ✅ | 100 % ✅ |  100 % ✅ |   100 % ✅ |

Umbral mínimo: 85 %.

<!-- /gen:coverage -->

## Seguridad

🚧 Próximamente · Etapa S5

## Uso de IA

🚧 Próximamente · Etapa S5

## Avance por etapa

<!-- gen:progress -->

**Avance general:** `█░░░░░░░░░` 2/32 issues cerradas

| Etapa                               | Estado | Avance            |
| ----------------------------------- | :----: | ----------------- |
| S0 Fundación y despliegue esqueleto |   🔵   | `█░░░░░░░░░` 2/31 |
| S1 · por definir                    |   🚧   | `░░░░░░░░░░` 0/0  |
| S2 Datos de pago y entrega          |   🚧   | `░░░░░░░░░░` 0/1  |
| S3 · por definir                    |   🚧   | `░░░░░░░░░░` 0/0  |
| S4 · por definir                    |   🚧   | `░░░░░░░░░░` 0/0  |
| S5 · por definir                    |   🚧   | `░░░░░░░░░░` 0/0  |

✅ completa · 🔵 en curso · 🚧 pendiente

<!-- /gen:progress -->
