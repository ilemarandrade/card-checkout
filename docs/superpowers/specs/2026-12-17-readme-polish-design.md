# Diseño: pasada final del README para la entrega (#182)

Fecha: 2026-12-17 · Entrega: viernes 2026-12-18, 10:00 · Issue: #182

## Intención

El README es lo primero que lee quien evalúa la prueba y suma 5 puntos, pero además es la puerta a los otros 95: la rúbrica del PDF (flujo 20, API 20, cobertura 30, despliegue 20, imágenes 5 y los bonus de seguridad, responsividad, CSS, código limpio, hexagonal y ROP) se verifica desde él. Hoy el contenido es correcto pero está ordenado como documentación técnica: no dice dónde se cumple cada requisito, no enumera las herramientas que la prueba pide y cuenta el flujo de trabajo en una frase.

Quien revisa es desconocido y es una prueba para optar a un trabajo, así que el README sirve a dos lectores: el que tiene prisa (60 segundos para ver que todo se cumple) y el que lee con calma (cómo se trabajó, cómo se usó la IA).

## Metas

- Una portada que en un vistazo dé: qué es, enlaces vivos (app, Swagger, Storybook) y un mapa **requisito de la prueba → dónde verlo**.
- Mostrar las herramientas que pide la prueba, con su versión y para qué se usan.
- Contar el flujo de trabajo (issue → rama → PR a `qa` → agentes → revisión → CI → release) y el aprovechamiento de la IA, de forma verificable.
- Que cada afirmación coincida con lo que hay en `qa` y en producción.
- Enlazar los artifacts de diseño (Design System y Vistas) para que el revisor vea cómo se pensó la interfaz, en lugar de capturas o GIF.

## No metas

- Reescribir lo que ya hacen #184 (ADRs, flujo de pago) y #187 (URLs, "Cómo probar").
- Cambiar código de apps, infraestructura o CI.
- Servicios externos de documentación (Chromatic, dbdocs).
- Que el README crezca sin estructura: lo largo debe quedar bajo secciones que se pueden saltar.

## Antimetas

- Un README que prometa algo que no está desplegado o no corre.
- Datos del proveedor de pagos o su nombre: ni el PDF ni sus credenciales se copian.
- Enlaces a artifacts que dejen de ser públicos sin que nadie lo note.

## Restricciones

- Español; código, identificadores y commits en inglés.
- Bloques `<!-- gen:* -->` intactos (se regeneran con `pnpm readme:sync`).
- Nuevas secciones obligatorias entran en `REQUIRED_SECTIONS` de `scripts/readme-sync/src/sections.mjs` con su prueba.
- Depende de #184 y #187: el PR se abre cuando ambos estén fusionados en `qa`, para no pelear por el mismo archivo.

## Enfoques considerados

- **A. Reordenar y completar** sin secciones nuevas grandes: cambio mínimo, pero no muestra dónde puntúa cada requisito.
- **B. Portada con mapa de la rúbrica y secciones de profundidad** (elegida por el owner): sirve a los dos lectores, a costa de más texto que mantener.
- **C. Como B, con el flujo y la IA en `docs/workflow.md`**: README más corto, pero el flujo con IA, que se quiere destacar, queda a un clic.

## Diseño (enfoque B)

Orden final del README, de arriba abajo:

1. **Portada:** título, una línea de qué es, badges y un bloque **Enlaces** donde cada enlace dice qué es y para qué sirve, sin imágenes:
   - 🛍️ App en producción y 🧪 app en QA (la tienda, para probar el flujo).
   - 📚 Swagger de producción (la API, con `Idempotency-Key` en `POST /api/transactions`).
   - 📘 Storybook (los componentes de la interfaz).
   - 🎨 Design System y 🖼️ Vistas (artifacts de diseño hechos con Claude).
   - 🧭 Cómo probar (pasos y tarjetas del sandbox).
2. **Qué destaca:** se conserva, ajustada a lo real.
3. **Mapa de la rúbrica** (sección nueva): tabla `Requisito de la prueba | Cómo se cumple | Dónde verlo`. Cubre cada fila del PDF: flujo de 5 pantallas, validación de tarjeta y marca, stock, recuperación tras refresh, Redux, ROP, hexagonal, PostgreSQL con semilla, Swagger, pruebas y cobertura, despliegue en AWS, HTTPS y cabeceras, responsividad y 320 px. Cada celda enlaza a una sección, archivo o URL.
4. **Tecnologías** (sección nueva): tabla `Herramienta | Versión | Para qué`, con lo que la prueba pide (React, Redux Toolkit, NestJS, PostgreSQL, Jest, AWS, flexbox/grid, API en sandbox, asistente de IA por CLI) y el resto del stack decidido en `CLAUDE.md`. Las versiones se leen de `package.json`/`CLAUDE.md`, no de memoria.
5. **Descripción, Avance, URLs desplegadas, Cómo probar:** se mantienen (#187).
6. **Diseño de la interfaz** (dentro de "Cómo probar" o justo debajo): enlaces a los dos artifacts públicos, [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997) (tokens, átomos, estados) y [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi) (las 5 pantallas en 320, 375 y escritorio), más `docs/design/design-system.md` y el Storybook. Sin imágenes en el repo. El texto aclara que el diseño se hizo con Claude (Claude Design y artifacts) y que la UI se implementó fiel a esos artifacts.
7. **Swagger, Endpoints, Arquitectura, Modelo de datos, Flujo de pago, Decisiones:** se mantienen (#184); solo se revisan redacción y coherencia.
8. **Flujo de trabajo** (sección nueva, antes de "Uso de IA"): el camino de una issue en 6 pasos con un diagrama Mermaid (`issue → rama → PR a qa → revisión → CI → release a main`), pilas de PR, convención de commits, tablero y qué decide el CI. Enlaza `issue-workflow` y `CLAUDE.md`.
9. **Uso de IA:** se amplía con los agentes por área, el revisor, el worker nocturno y evidencia verificable (PR con `Progreso`, commits con coautoría). Sin repetir el flujo.
10. **Cómo correr en local, Cobertura, Seguridad:** se revisan y se actualiza "Seguridad", que hoy aún dice "🚧 Próximamente" para lo que ya existe (tokenización, cabeceras) según el estado real.
11. **Cómo se mantiene este README.**

Se agregan a `REQUIRED_SECTIONS`: `Mapa de la rúbrica`, `Tecnologías` y `Flujo de trabajo`, y al índice "📑 Contenido".

## Decisiones tomadas por mí (a revisar)

- Las secciones nuevas se llaman `Mapa de la rúbrica`, `Tecnologías` y `Flujo de trabajo`.
- El mapa de la rúbrica no cita puntajes, solo requisitos: evita parecer una autoevaluación.
- Las versiones de la tabla se verifican contra los `package.json` al implementar.
- "Tecnologías" y "Uso de IA" incluyen una fila/viñeta de diseño con Claude (Design System y Vistas como artifacts); el nombre exacto de la herramienta se confirma con el owner al implementar.
- Los artifacts son públicos (verificado el 2026-12-17); se enlazan con las URLs que ya usa `apps/web/CLAUDE.md`.
- La revisión de coherencia recorre cada sección contra `qa`: lo que no exista se marca o se quita, nunca se deja como promesa.

## Pendiente para quien construya

- Cuando #184 y #187 estén en `qa`, rebasar el trabajo sobre ese estado (merge, no rebase) y regenerar `gen:*` con `pnpm readme:sync`.
- Revisar de nuevo que los dos artifacts sigan públicos antes de la entrega.

## Criterios de aceptación propuestos (la issue los dejaba por definir)

- [ ] Cada fila de la rúbrica del PDF tiene su fila en "Mapa de la rúbrica" y cada enlace abre.
- [ ] "Tecnologías" lista lo que pide la prueba con versión verificada contra `package.json`.
- [ ] "Flujo de trabajo" y "Uso de IA" describen lo que existe hoy (agentes, `issue-workflow`, worker nocturno, pilas de PR).
- [ ] Ninguna sección dice "Próximamente" para algo ya construido.
- [ ] Los enlaces a Design System y Vistas están en el README y abren sin sesión.
- [ ] Las tres secciones nuevas están en `REQUIRED_SECTIONS`, con prueba.
- [ ] `pnpm readme:check` → exit 0; prettier y `content-guard --staged` limpios; sin el nombre de la empresa evaluadora ni credenciales.
