# README polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar el README como puerta del revisor: portada con enlaces rotulados, mapa de la rúbrica, tecnologías, flujo de trabajo e IA, todo coherente con `qa`.

**Architecture:** Solo documentación y `scripts/readme-sync`. Las tres secciones nuevas entran como obligatorias (`REQUIRED_SECTIONS`) para que `readme:check` las proteja. Los bloques `<!-- gen:* -->` no se editan a mano.

**Tech Stack:** Markdown, Mermaid, Node (`node:test`) para `scripts/readme-sync`.

**Spec:** [`docs/superpowers/specs/2026-12-17-readme-polish-design.md`](../specs/2026-12-17-readme-polish-design.md) · Issue #182.

## Global Constraints

- README en español; código, identificadores y commits en inglés (Conventional Commits con scope `docs` o `repo`).
- Nunca el nombre de la empresa evaluadora ni credenciales o llaves del proveedor: se dice "proveedor de pagos". El PDF de la prueba no se copia.
- Sin imágenes, capturas ni GIF: solo enlaces rotulados.
- Bloques `<!-- gen:* -->` intactos; si cambian, `pnpm readme:sync`.
- Cada afirmación debe coincidir con `qa`; lo que no exista se marca `🚧 Próximamente` o se quita.
- Ramas: `docs/182-readme-polish` (ya fusionada en `qa` por #197 con el diseño, el plan y las tablas del modelo de datos); el resto sale de una rama nueva desde `origin/qa`; PR hacia `qa` con `Closes #182`, merge commit.
- Antes de empezar: #184 (PR #194) y #185 (PR #193) deben estar fusionados en `qa` para no pelear por el README ni dejar `gen:endpoints` vacío; hacer `git merge origin/qa` en la rama.

## Review Focus

- Un enlace del mapa de la rúbrica que apunte a un ancla que no existe (los anclas de GitHub quitan emojis y acentos de forma particular).
- Una versión en "Tecnologías" distinta de la del `package.json`.
- Que "Seguridad" siga diciendo "Próximamente" para cabeceras, Helmet o throttling que ya existen (o que prometa algo que no existe).
- Que un artifact de diseño deje de ser público.
- Que `readme:check` pase aunque falte una sección nueva (la prueba lo debe impedir).
- Que el README siga diciendo "Próximamente" o "llega con la etapa Sx" para algo ya entregado (la tabla de la Task 6, paso 2, lista los sitios conocidos).

---

### Task 1: Secciones obligatorias nuevas

**Files:**

- Modify: `scripts/readme-sync/src/sections.mjs`
- Test: `scripts/readme-sync/test/sections.test.mjs`

**Interfaces:**

- Produces: `REQUIRED_SECTIONS` incluye `'Mapa de la rúbrica'`, `'Tecnologías'` y `'Flujo de trabajo'` (en ese orden de aparición en el README: tras `'Descripción'`, `'Descripción'`→`'Mapa de la rúbrica'`→`'Tecnologías'`→...→`'Decisiones'`→`'Flujo de trabajo'`→`'Cómo correr en local'`).

- [ ] **Step 1: Test que falla**

En `sections.test.mjs` añadir `test('missingSections requires the three polish sections')` que, para cada título de `['Mapa de la rúbrica', 'Tecnologías', 'Flujo de trabajo']`, borre su `## título\n` del README `full` y espere `missingSections(...)` igual a `[título]`.

- [ ] **Step 2: Verlo fallar**

Run: `node --test scripts/readme-sync/test/sections.test.mjs`
Expected: FAIL (los títulos no están en `REQUIRED_SECTIONS`).

- [ ] **Step 3: Añadir los tres títulos a `REQUIRED_SECTIONS`** en las posiciones indicadas.

- [ ] **Step 4: Verlo pasar**

Run: `node --test scripts/readme-sync/test/*.test.mjs`
Expected: todas pasan.

- [ ] **Step 5: Commit** — `test(repo): require the mapa, tecnologías and flujo sections in the README` (solo estos dos archivos; `readme:check` fallará hasta la Task 6, es esperado).

### Task 2: Portada con enlaces rotulados e índice

**Files:**

- Modify: `README.md` (encabezado, bloque `Enlaces`, índice "📑 Contenido")

**Interfaces:**

- Consumes: URLs verificadas en #187 (producción `https://d1suu2n3xh3ib4.cloudfront.net`, QA `https://card-checkout-web.pages.dev`, Storybook `https://ilemarandrade.github.io/card-checkout/`) y los artifacts [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997) y [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi).

- [ ] **Step 1: Reemplazar la línea "Pruébalo ahora"** por un bloque `Enlaces` (lista) con un enlace por línea y su propósito: 🛍️ app en producción, 🧪 app en QA, 📚 Swagger de producción (`/api/docs`, con `Idempotency-Key` en `POST /api/transactions`), 📘 Storybook, 🎨 Design System, 🖼️ Vistas (ambos "hechos con Claude"), 🧭 Cómo probar.
- [ ] **Step 2: Verificar cada URL** con `curl -s -o /dev/null -w '%{http_code}'`; esperado 200 (Storybook puede dar 404 hasta el primer despliegue: si es así, queda como `🚧 se publica con S5-4`).
- [ ] **Step 3: Actualizar el índice** con las secciones nuevas, en el orden del README.
- [ ] **Step 4: Commit** — `docs(repo): label every link in the README cover`.

### Task 3: Mapa de la rúbrica

**Files:**

- Modify: `README.md` (sección `## 🎯 Mapa de la rúbrica`, después de "Descripción")

- [ ] **Step 1: Tabla `Requisito de la prueba | Cómo se cumple | Dónde verlo`** con una fila por requisito, sin puntajes: flujo de 5 pantallas, validación y marca de tarjeta, stock, recuperación tras refresh, Redux (Flux), arquitectura hexagonal, ROP, PostgreSQL con semilla, Swagger público, modelo de datos, pruebas y cobertura (>80 %), despliegue en AWS, HTTPS y cabeceras de seguridad, responsividad desde 320 px, Storybook/diseño.
- [ ] **Step 2: Cada celda "Dónde verlo" enlaza** a una sección del README (ancla), un archivo del repo o una URL viva. Probar cada ancla: los de GitHub salen del encabezado sin emoji, en minúsculas y con guiones.
- [ ] **Step 3: Comprobar** que cada afirmación existe (por ejemplo `grep -rn "Idempotency-Key" apps/api/src`, y el umbral en `apps/*/jest.config.ts`).
- [ ] **Step 4: Commit** — `docs(repo): add the requirements map to the README`.

### Task 4: Tecnologías

**Files:**

- Modify: `README.md` (sección `## 🧰 Tecnologías`, después del mapa)

- [ ] **Step 1: Leer las versiones** de `package.json`, `apps/api/package.json`, `apps/web/package.json`, `infra/package.json` y `.nvmrc` (no de memoria). Mínimo: Node, pnpm, TypeScript, NestJS, Prisma, PostgreSQL, React, Vite, Redux Toolkit, React Router, Tailwind, Jest, Storybook, AWS CDK.
- [ ] **Step 2: Tabla `Herramienta | Versión | Para qué`**, marcando con ⭐ lo que pide la prueba (React, Redux, NestJS, PostgreSQL, Jest, AWS, flexbox/grid, API en sandbox) y una fila de diseño y asistencia con Claude (el nombre exacto de la herramienta de diseño lo confirma el owner en la revisión del PR).
- [ ] **Step 3: Comprobar** cada versión con `grep` contra su `package.json`.
- [ ] **Step 4: Commit** — `docs(repo): list the tools and versions in the README`.

### Task 5: Flujo de trabajo e IA

**Files:**

- Modify: `README.md` (sección nueva `## 🔄 Flujo de trabajo` antes de "Cómo correr en local"; ampliar `## 🤖 Uso de IA`)

- [ ] **Step 1: Flujo de trabajo:** diagrama Mermaid `flowchart LR` con `issue → rama <type>/<n>-<slug> → PR a qa → code-reviewer → CI → merge → release a main`, y debajo viñetas cortas: Conventional Commits validados, merge commit sin squash, pilas de PR (profundidad máxima 5), tablero (Todo → In Progress → QA → Done) y qué verifica el CI. Enlaza `CLAUDE.md` y `.claude/skills/issue-workflow/SKILL.md`.
- [ ] **Step 2: Uso de IA:** conservar las viñetas actuales y añadir: agentes por área (`api-builder`, `web-builder`, `infra-builder`), revisor `code-reviewer`, `rubric-auditor`, worker nocturno (`claude-ops`), diseño hecho con Claude (artifacts), y la evidencia verificable (PR con `## Progreso`, coautoría en commits). Sin repetir el flujo.
- [ ] **Step 3: Verificar** que cada agente y skill citado existe en `.claude/agents` y `.claude/skills`.
- [ ] **Step 4: Commit** — `docs(repo): document the workflow and the use of AI in the README`.

### Task 6: Seguridad, coherencia y cierre

**Files:**

- Modify: `README.md` ("Seguridad" y cualquier "🚧 Próximamente" obsoleto)

- [ ] **Step 1: Seguridad:** comprobar en `infra/lib` si existen HSTS, CSP, `X-Frame-Options` y en `apps/api/src` Helmet y throttling (`grep -rn "helmet\|Throttler\|Strict-Transport" infra/lib apps/api/src`). Mover a "Lo que ya aplica hoy" lo que exista (tokenización en el navegador incluida) y dejar `🚧 Próximamente` solo para lo que no.
- [ ] **Step 2: Auditoría de coherencia.** Corregir contra `qa` cada afirmación desfasada (las líneas son las de `qa` al 2026-12-17, buscar por el texto):

  | Dónde                       | Dice hoy                                                                              | Debe decir                                                                                                                      |
  | --------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
  | Aviso "Estado" (inicio)     | "avanza por etapas (S0 → S5)… `🚧 Próximamente`"                                      | Etapas S0 a S4 entregadas y S5 en curso; mantener la frase de cómo se actualiza.                                                |
  | `gen:endpoints`             | "🚧 Próximamente · Etapa S1"                                                          | Tabla real de endpoints. Se regenera con `readme:sync` cuando exista el documento OpenAPI versionado (PR #193, issue #185).     |
  | Arquitectura, última línea  | "🚧 Los diagramas de despliegue llegan con la Etapa S0"                               | Quitar la promesa; enlazar el ADR 0002 y describir CloudFront → ALB → ECS → RDS (S0 ya está desplegada).                        |
  | Flujo de pago, introducción | "Así será el cobro… (🚧 se implementa entre las etapas S2 y S4)"                      | "Así es el cobro de punta a punta" (S2 a S4 ya están en `main`).                                                                |
  | Pantalla 1: productos       | "El botón de pago aún no hace nada: llega con el modal de la etapa S2"                | El botón abre el modal de tarjeta y entrega.                                                                                    |
  | Cómo correr en local        | "🚧 El despliegue en AWS se documenta aquí cuando exista el primer deploy (Etapa S0)" | Cómo se despliega hoy (`deploy.yml` a `main`, `deploy-qa.yml` a `qa`) y enlazar a "URLs desplegadas".                           |
  | `gen:coverage`              | "🚧 Próximamente · Etapa S1"                                                          | Cifras reales: correr `pnpm test:cov` y luego `readme:sync` (el bloque no se escribe a mano).                                   |
  | Seguridad                   | "🚧 Próximamente: S2 y S3… S5"                                                        | Lo que ya existe (tokenización en el navegador, cabeceras de CloudFront si están en `infra/lib`) pasa a "Lo que ya aplica hoy". |

- [ ] **Step 2b: Avance por etapa.** El bloque `gen:progress` cuenta issues **cerradas** en GitHub, y una issue se cierra con el release a `main`; por eso etapas ya liberadas pueden verse incompletas. Regenerar con `node scripts/readme-sync/src/cli.mjs --write --only progress` (necesita `gh` autenticado) justo antes de abrir el PR, y anotar en el PR cualquier etapa entregada cuyas issues sigan abiertas para que el owner las cierre o corrija el tablero. No se edita a mano.
- [ ] **Step 3: Regenerar y comprobar:**

Run: `node scripts/readme-sync/src/cli.mjs --write` y luego `node scripts/readme-sync/src/cli.mjs --check`
Expected: exit 0.

- [ ] **Step 4: Calidad:** `pnpm exec prettier --check .`, `node scripts/content-guard/src/cli.mjs --staged` (exit 0) y `grep` de los términos protegidos de `.local/guard-terms.txt` sobre el diff, sin imprimirlos.
- [ ] **Step 5: Commit, push y PR** hacia `qa` con `Closes #182`, `## Progreso` con los criterios del spec y las verificaciones (✅/❌/⏭️); revisión con `code-reviewer`; `gh issue edit 182 --add-label claude:pr-open`.

---

## Self-Review

- Cobertura del spec: portada (T2), mapa (T3), tecnologías (T4), flujo e IA (T5), seguridad y coherencia (T6), secciones obligatorias con prueba (T1), artifacts y Claude (T2, T4, T5).
- Sin capturas ni imágenes en ninguna tarea.
- Nombres consistentes: `Mapa de la rúbrica`, `Tecnologías`, `Flujo de trabajo` en T1, T3, T4 y T5.
- Review Focus cubierto: anclas (T3 paso 2), versiones (T4 paso 3), seguridad (T6 paso 1), artifacts públicos (T2 paso 2 y nota del spec), sección faltante (T1).
