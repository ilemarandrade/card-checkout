# README automatizado Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un `README.md` legible y con iconos que se mantiene al día: narrativa escrita por el agente en cada issue, datos generados por `scripts/readme-sync` y verificados en CI.

**Architecture:** Script Node 22 sin dependencias (`.mjs`, `node --test`, como `content-guard` y `project-status`). Funciones puras (parsear marcadores, reemplazar bloques, generar tablas) y un CLI delgado. La narrativa vive en el README; los datos van entre marcadores `<!-- gen:<nombre> -->…<!-- /gen:<nombre> -->`.

**Tech Stack:** Node 22, `node:test`, GitHub Actions, Mermaid. Sin librerías nuevas. `progress` usa `gh issue list --json` (ya instalado en CI y local).

**Spec:** [`docs/superpowers/specs/2026-12-16-readme-automation-design.md`](../specs/2026-12-16-readme-automation-design.md) (secciones obligatorias del diseño general: §9.4 de `2026-12-15-card-checkout-design.md`).

## Global Constraints

- Docs y README en español; código, identificadores y commits en inglés (Conventional Commits con scope `repo`, `ci` o `docs`).
- Nunca aparece el nombre de la empresa evaluadora: se dice "proveedor de pagos". `content-guard --staged` limpio.
- Sin issue no hay trabajo: cada tarea de este plan es una issue (rama `<type>/<n>-<slug>` desde `qa`, PR a `qa` con `Closes #n`, merge commit).
- Versiones fijadas exactas; sin dependencias nuevas (si hiciera falta una: comentar 2–4 opciones y poner `claude:blocked`).
- Número de tarjeta y CVC nunca aparecen en ejemplos del README. Montos en centavos COP.
- Mínimo de cobertura del repo: 85 %; el script también se cubre con `node --test --experimental-test-coverage`.

## Review Focus

- Marcador de apertura sin cierre, o anidado: `readme-sync` falla con el nombre del bloque, no lo corrompe.
- Fuente ausente (sin `apps/api/openapi.json`, sin `schema.prisma`, sin cobertura): el bloque queda en `🚧 Próximamente · Etapa Sn`, no falla ni queda vacío.
- Ejecutar `--write` dos veces seguidas no produce diff (idempotente).
- Saltos de línea CRLF en Windows no hacen que `--check` falle en Linux (`.gitattributes` ya normaliza; el script compara normalizando `\r\n`).
- `progress` no se incluye en `--check` (depende del estado de GitHub y haría fallar PRs sin tocar nada).

## Mapa de archivos

| Archivo                                  | Responsabilidad                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| `scripts/readme-sync/src/blocks.mjs`     | Parsear y reemplazar bloques entre marcadores                            |
| `scripts/readme-sync/src/generators.mjs` | Un generador puro por bloque (`progress`, `coverage`, `endpoints`, `er`) |
| `scripts/readme-sync/src/sections.mjs`   | Lista de secciones obligatorias y su chequeo                             |
| `scripts/readme-sync/src/cli.mjs`        | `--write`, `--check`; lee fuentes y llama a lo anterior                  |
| `scripts/readme-sync/test/*.test.mjs`    | Pruebas                                                                  |
| `README.md`                              | Narrativa y marcadores                                                   |

---

### Task 1: Motor de bloques y `readme-sync` (CLI)

Issue sugerida: `feat(repo): add readme-sync engine with gen blocks and check mode`

**Files:**

- Create: `scripts/readme-sync/package.json`, `scripts/readme-sync/src/blocks.mjs`, `scripts/readme-sync/src/cli.mjs`
- Test: `scripts/readme-sync/test/blocks.test.mjs`
- Modify: `package.json` (raíz) — scripts `readme:sync` (`node scripts/readme-sync/src/cli.mjs --write`) y `readme:check` (`… --check`)

**Interfaces:**

- Produces: `replaceBlock(text: string, name: string, body: string): string`, `listBlocks(text: string): string[]`, `normalizeEol(text: string): string`. Lanzan `Error("gen:<name>: <causa>")` si falta cierre, hay anidado o el bloque no existe.
- Produces: CLI `readme-sync [--write|--check] [--only <nombre,...>]`, código de salida 0/1, mensajes en español.

- [ ] **Step 1: Write the failing tests** en `blocks.test.mjs`: `replaces only the named block body`, `is idempotent when applied twice`, `throws naming the block when the closing marker is missing`, `throws on nested markers`, `ignores CRLF differences in normalizeEol`.
- [ ] **Step 2: Run** `node --test scripts/readme-sync/test/*.test.mjs` → FAIL (módulo no existe).
- [ ] **Step 3: Implement** `blocks.mjs` con las firmas de arriba (regex por nombre; validar antes de reemplazar).
- [ ] **Step 4: Implement** `cli.mjs`: `--write` reescribe `README.md` y `--check` sale 1 listando bloques desfasados (sin imprimir contenido). `--only` limita a los bloques dados.
- [ ] **Step 5: Run** los tests → PASS; `pnpm run readme:check` con un README de prueba sin marcadores → sale 0.
- [ ] **Step 6: Commit** `feat(repo): add readme-sync engine with gen blocks and check mode (#<n>)`

---

### Task 2: Generadores de datos

Issue sugerida: `feat(repo): add readme-sync generators for progress, coverage, endpoints and er`

**Files:**

- Create: `scripts/readme-sync/src/generators.mjs`
- Test: `scripts/readme-sync/test/generators.test.mjs`
- Modify: `scripts/readme-sync/src/cli.mjs` (lee las fuentes y arma el mapa de generadores)

**Interfaces:**

- Consumes: `replaceBlock` (Task 1).
- Produces (todas puras, devuelven Markdown):
  - `renderProgress(issues: {number:number; title:string; state:'OPEN'|'CLOSED'; milestone:{title:string}|null; labels:{name:string}[]}[]): string` — tabla por etapa S0–S5 con ✅ (cerrada), 🔵 (con PR/`In Progress`) y 🚧 (abierta), más una barra de avance `████░░ 4/22`.
  - `renderCoverage(summaries: {api?: CoverageSummary; web?: CoverageSummary}): string` — tabla líneas/ramas/funciones/sentencias con ✅ si ≥ 85 y ❌ si no; apartado ausente → `🚧 Próximamente · Etapa S1`.
  - `renderEndpoints(openapi: OpenApiDoc | null): string` — tabla método · ruta · resumen; `null` → `🚧 Próximamente · Etapa S1`.
  - `renderEr(prismaSchema: string | null): string` — bloque ` ```mermaid ` `erDiagram` con modelos, campos y relaciones; `null` → `🚧 Próximamente · Etapa S1`.
- Fuentes que lee el CLI (ausentes = `null`): `gh issue list --state all --limit 200 --json number,title,state,milestone,labels`, `apps/api/coverage/coverage-summary.json`, `apps/web/coverage/coverage-summary.json`, `apps/api/openapi.json`, `apps/api/prisma/schema.prisma`.

- [ ] **Step 1: Write the failing tests** (una por generador): `renderProgress groups by milestone and counts closed issues`, `renderCoverage marks a metric below 85 with ❌`, `renderCoverage shows the coming-soon placeholder when a workspace has no summary`, `renderEndpoints lists method, path and summary sorted by path`, `renderEndpoints returns the placeholder for null`, `renderEr emits one entity per model and a relation line for each @relation`, `renderEr returns the placeholder for null`.
- [ ] **Step 2: Run** los tests → FAIL.
- [ ] **Step 3: Implement** los cuatro generadores. El parser de Prisma es solo lo necesario (modelos, tipos escalares, `@relation`); si el esquema no se entiende, lanza error con el modelo problemático.
- [ ] **Step 4: Wire** en `cli.mjs`; `--check` compara **solo** `coverage`, `endpoints` y `er`; `progress` solo se escribe con `--write` (Review Focus).
- [ ] **Step 5: Run** `node --test scripts/readme-sync/test/*.test.mjs` → PASS y cobertura del script ≥ 85.
- [ ] **Step 6: Commit** `feat(repo): add readme-sync generators for progress, coverage, endpoints and er (#<n>)`

---

### Task 3: Secciones obligatorias y puertas (CLAUDE.md, issue-workflow, CI)

Issue sugerida: `ci(repo): enforce readme sections and sync check in verify`

**Files:**

- Create: `scripts/readme-sync/src/sections.mjs`
- Test: `scripts/readme-sync/test/sections.test.mjs`
- Modify: `scripts/readme-sync/src/cli.mjs` (`--check` también valida secciones), `.github/workflows/ci.yml` (paso tras `test:cov`), `CLAUDE.md` (Definición de terminado, Comandos), `.claude/skills/issue-workflow/SKILL.md` (paso "README"), `.github/pull_request_template.md` (casilla)

**Interfaces:**

- Produces: `REQUIRED_SECTIONS: string[]` (descripción, URLs desplegadas, Swagger, arquitectura, modelo de datos, flujo de pago, decisiones, cómo correr en local, cobertura, seguridad, uso de IA — las del §9.4 del diseño general) y `missingSections(readme: string): string[]` (compara por encabezado `##`, ignorando iconos y mayúsculas).

- [ ] **Step 1: Write the failing tests**: `missingSections returns every required heading absent`, `missingSections ignores emoji and case in headings`, `missingSections accepts a coming-soon section as present`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `sections.mjs` y llamarlo desde `--check` (falla listando las secciones que faltan).
- [ ] **Step 4: Add** a `ci.yml`, después de `pnpm run test:cov` y antes de `build`: `- run: pnpm run readme:check`.
- [ ] **Step 5: Edit** `CLAUDE.md`: en _Definición de terminado_ añadir "README actualizado si la issue cambia algo visible (narrativa) y `pnpm readme:sync` sin diff"; en _Comandos_ añadir `pnpm readme:sync` y `pnpm readme:check`. En `issue-workflow` añadir el paso previo al PR: "actualizar README y correr `pnpm readme:sync`". En la plantilla de PR, la casilla `- [ ] README actualizado (o no aplica)`.
- [ ] **Step 6: Verify** `pnpm run readme:check` → sale 0 con el README de la Task 4; luego quitar a mano un encabezado obligatorio → sale 1 nombrándolo (revertir el cambio).
- [ ] **Step 7: Commit** `ci(repo): enforce readme sections and sync check in verify (#<n>)`

---

### Task 4: README inicial con la experiencia de lectura

Issue sugerida: `docs(repo): write the initial readme with sections, icons and coming-soon stages`

**Files:**

- Create: `README.md`
- Modify: ninguno más (los marcadores los rellena `pnpm readme:sync`)

**Interfaces:**

- Consumes: marcadores `progress`, `coverage`, `endpoints`, `er` y `REQUIRED_SECTIONS` (Tasks 1–3).

Contenido y estilo (decididos aquí; el implementador redacta el texto):

- Cabecera: título, una frase de propósito, insignias (CI con `ci.yml`, licencia MIT, Node 22, pnpm 10) y tabla de contenidos con enlaces.
- Un `##` por sección obligatoria, con icono: 📖 descripción, 🌐 URLs desplegadas, 📚 Swagger, 🏗️ arquitectura (diagrama Mermaid hexagonal), 🗄️ modelo de datos (`gen:er`), 💳 flujo de pago (Mermaid de secuencia), 🧭 decisiones (enlaces a ADRs y al diseño), 🚀 cómo correr en local, 🧪 cobertura (`gen:coverage`), 🔒 seguridad, 🤖 uso de IA.
- Además: 🗺️ avance por etapa (`gen:progress`) y 🔌 endpoints (`gen:endpoints`) con su placeholder 🚧 hasta que existan.
- Lo que ya existe en S0 se escribe completo: monorepo y mapa de carpetas, requisitos (Node 22, pnpm 10), `pnpm install`, comandos de calidad, flujo de ramas `issue → PR → qa → main`, guardián de términos, CI y tablero. El resto lleva `🚧 Próximamente · Etapa Sn`.
- Aparte, una sección **✨ Qué destaca** para el revisor: hexagonal + ROP, TDD y cobertura ≥ 85, historial por issue, guardián de contenido, agentes de IA con puertas de revisión.
- Cómo correr en local: comandos copiables en bloques; solo los que ya funcionan, el resto como 🚧.

- [ ] **Step 1: Write** `README.md` con las secciones y los marcadores vacíos.
- [ ] **Step 2: Run** `pnpm run readme:sync` → rellena `progress` desde GitHub y deja el resto en 🚧.
- [ ] **Step 3: Verify** `pnpm run readme:check` → sale 0; `pnpm exec prettier --check README.md` → OK; `node scripts/content-guard/src/cli.mjs --staged` → limpio.
- [ ] **Step 4: Verify** visual: abrir el README en el visor de Markdown y revisar que los diagramas Mermaid renderizan y que a 375 px no hay tablas desbordadas.
- [ ] **Step 5: Commit** `docs(repo): write the initial readme with sections, icons and coming-soon stages (#<n>)`

---

## Operación continua

Cada issue futura que cambie algo visible (endpoint, comando, despliegue, decisión) actualiza la narrativa y corre `pnpm readme:sync`; CI lo comprueba. Al cerrar cada etapa, se corre `readme:sync` completo (incluido `progress`) y se commitea en el PR de cierre. Las tareas 1–3 deben salir antes del resto de S1 para que toda issue posterior nazca con la puerta puesta; la 4 puede ir en paralelo con la 3.

## Autorevisión

- **Cobertura del diseño:** narrativa (Task 4 + DoD en Task 3), marcadores y generadores (Tasks 1–2), CI y secciones (Task 3), placeholders 🚧 (Tasks 2 y 4), `content-guard` (Task 4, paso 3).
- **Decisión mía:** `--check` excluye `progress`; el diseño decía "bloques desfasados fallan", pero `progress` depende de GitHub y rompería PRs ajenos.
- **Decisión mía:** el chequeo de secciones vive en `readme-sync` y no en `rubric-check`, que aún no existe; cuando se cree, puede llamar a `missingSections`.
- **Dependencia abierta:** `apps/api/openapi.json` lo producirá la issue del API (S1); hasta entonces el bloque `endpoints` queda en 🚧.
