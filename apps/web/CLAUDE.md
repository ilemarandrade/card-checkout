# apps/web

Reglas del frontend. Complementan el `CLAUDE.md` raíz.

## Estructura

Screaming architecture: `app/`, `shared/`, `catalog/`, `checkout/`, `transaction/`. Cada componente en su carpeta: `Nombre.tsx`, `Nombre.stories.tsx`, `Nombre.spec.tsx`, `index.ts`.

## Barrels

- Un `index.ts` por carpeta de componente o pantalla (solo reexporta) y el `index.ts` de la API pública de cada dominio (explícito, sin `export *`).
- **No** barrels agregados (`atoms/index.ts`, `ui/index.ts`).
- Imports siempre por la carpeta, con el alias `@/`.

## Límites

- `shared/` no importa dominios.
- Un dominio importa de otro solo por su `index.ts`.
- Un átomo no importa moléculas ni plantillas.
- Solo las pantallas y los organismos contenedores leen el store.

## Estilos

- Solo clases de Tailwind generadas por nuestro tema.
- Sin valores arbitrarios (`[...]`), sin `style` en línea, sin CSS fuera de `src/shared/design-system/`.
- **Todo componente se basa en `docs/design/design-system.md`. Si falta un token o un átomo, se bloquea la issue (`claude:blocked`); no se inventa.**

## API

- **Lectura obligatoria antes de llamar a la API: [`docs/api/conventions.md`](../../docs/api/conventions.md).** Toda respuesta llega como `{ status, meta: { traceId, pagination? }, code, message, data }`.
- Un solo cliente HTTP (la instancia de axios de `shared/api`), con interceptores que envían `X-Trace-Id` y convierten todo error en `ApiError` (`status`, `code`, `message`, `traceId`).
- La lógica decide con `status` y `code`; `message` es para mostrar y no se compara.
- Las fechas llegan en ISO 8601 UTC y se muestran en hora de Colombia; los montos llegan en centavos.

## Persistencia

Lista blanca en `localStorage`: token del proveedor, marca, últimos 4, titular y datos de entrega. **Nunca** número de tarjeta, CVC ni fecha completa.

## Pruebas y Storybook

- Toda pieza de UI tiene su story; las stories se reutilizan en Jest con `composeStories`.
- Cobertura mínima 85 %.

## react-best-practices

Aplicar el skill `react-best-practices` solo en sus categorías de cliente (`async-`, `bundle-`, `client-`, `rerender-`, `rendering-`, `js-`, `advanced-`). Ignorar `server-*` y lo propio de Next.js (`next/dynamic` → `React.lazy`). Su regla `bundle-barrel-imports` se interpreta como "sin barrels agregados".
