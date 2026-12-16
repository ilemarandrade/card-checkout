# Card Checkout

SPA móvil y API que cobran un producto con tarjeta en el sandbox de un proveedor de pagos. Diseño y plan en `docs/superpowers/`.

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
