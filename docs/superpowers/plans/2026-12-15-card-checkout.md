# Card Checkout — Plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`).

**Objetivo:** una SPA móvil (React + Redux) y una API (Nest, hexagonal + ROP) que cobran un producto con tarjeta en el sandbox de un proveedor de pagos, desplegadas en AWS con cobertura ≥ 85 % (el enunciado pide más de 80 %).

**Arquitectura:** monorepo con pnpm 10 workspaces (`apps/api`, `apps/web`, `infra`, `scripts/*`). En el backend, cada funcionalidad tiene sus capas hexagonales (#108): el núcleo `domain` es puro, `application` contiene casos de uso que devuelven `Result` y los adaptadores (Prisma, HTTP del proveedor y Nest) quedan en los bordes. El frontend usa diseño atómico sobre tokens CSS, con Redux Toolkit y persistencia segura en `localStorage`. CloudFront sirve el frontend desde S3 y enruta `/api/*` a un ALB que apunta a ECS Fargate, con RDS PostgreSQL detrás.

**Stack:** Node 22, TypeScript 5, NestJS 10, Prisma 5, PostgreSQL 16, React 18, Vite 5, Redux Toolkit 2, React Router 6, Jest 29, Testing Library, Storybook 8, AWS CDK v2, Husky 9, commitlint, lint-staged, ESLint 9 (flat config), Prettier 3, gitleaks.

**Spec:** `docs/superpowers/specs/2026-12-15-card-checkout-design.md` (léelo junto con este plan).

## Vigencia (2026-12-17, #114)

Este plan se escribió el 2026-12-15 y se alineó con lo construido y decidido hasta S1. **Lo que ya está en `qa` manda sobre el texto:** si una tarea no coincide con el código, se sigue el código y se corrige el plan en una issue.

- **Hecho (S0 y S1, en `qa` o con PR abierto):** tareas 1–5, 14, 22, 28, 29 y 30. No se reimplementan.
- **Parciales:** tareas 6, 7, 9, 12, 16, 17, 18, 20 y 21. Lo de S1 (producto, catálogo y pantalla 1) está hecho; lo de transacción, cliente, entrega, pago, formularios y pantallas 2–4 falta. La nota de cada tarea dice qué parte queda.
- **Estructura de la API:** una carpeta por funcionalidad con las capas dentro, `apps/api/src/<funcionalidad>/{domain,application,infrastructure,interfaces}/` y `<funcionalidad>.module.ts`, más `apps/api/src/shared/` (spec §5.1 y `apps/api/CLAUDE.md`). Los archivos van directo en cada capa, sin subcarpetas `entities/` ni `ports/`. Los fakes en memoria viven en `apps/api/test/fakes/`.
- **Estructura de la web:** `shared/ui/{atoms,molecules,templates}`, `shared/lib/<util>/`, `shared/api/` y, por dominio, `<dominio>/{api,store,components,screens}` (spec §6.2). No hay `src/components/` global.
- **Comandos:** `pnpm <script>` en la raíz y `pnpm --filter <api|web|infra> <script>` por paquete.
- **Decisiones nuevas:** formularios, modal, validación y cuotas en spec §6.7; transición atómica de `applyFinalStatus` en spec §5.4; fecha y prioridades en spec §12.

## Restricciones globales

- **Herramientas no definidas en el spec → preguntar primero.** Antes de agregar cualquier librería o patrón que el spec no fije, el agente se detiene y presenta 2–4 opciones con trade-offs y una recomendación; el usuario elige. Lo que el spec ya fija (React, Redux Toolkit, axios, react-hook-form + zod, Nest, Prisma, class-validator, zod para env, `@nestjs/schedule`, Jest, Storybook, CDK; versiones en el spec y en el roadmap de cada etapa) no se pregunta.
- **Slices verticales:** cada feature se entrega con su vista, su endpoint y su despliegue juntos; no quedan vistas ni endpoints huérfanos. Las issues se crean de a una, al empezar cada parte.
- Ningún archivo, rama, commit, issue ni PR contiene los términos protegidos. Los términos se leen de `GUARD_TERMS` (env) → `.local/guard-terms.txt` → secreto `GUARD_TERMS` en Actions. Si no hay lista, el chequeo falla cerrado, y nunca se imprime el término encontrado.
- El proveedor se nombra siempre "payment provider" (`PAYMENT_PROVIDER_*`). Sus URLs y llaves solo van en env o en Secrets Manager. `.env.example` lleva los nombres con valores vacíos.
- El número de tarjeta y el CVC nunca llegan a la API ni a `localStorage`. Solo se guardan el token, la marca, los últimos 4 dígitos y el titular.
- Montos en **centavos COP** (`number` entero).
- `applyFinalStatus` y cualquier transición de estado se hacen con una actualización condicional (`WHERE status = 'PENDING'`), y el stock y la entrega solo cambian si afectó 1 fila.
- Cobertura con Jest: `coverageThreshold.global` = 85 en lines, statements, functions y branches, en `apps/api` y `apps/web`. Se excluyen de la cobertura solo `main.ts`, `*.module.ts`, `*.stories.tsx`, `src/main.tsx` y la configuración; en `infra`, los `scripts/**/*.cli.ts` (solo conectan piezas ya probadas).
- `domain/` no importa `@nestjs/*`, `@prisma/*`, `infrastructure/` ni `interfaces/`. `application/` solo importa `domain/` (propio o de `shared/`). Una funcionalidad solo usa de otra su `domain/` o un puerto exportado por su módulo.
- Casos de uso: `execute(...): Promise<Result<Out, DomainError>>`. No hay `throw` en `domain/` ni en `application/`.
- Todas las respuestas HTTP siguen [`docs/api/conventions.md`](../../api/conventions.md): sobre `{ status, meta: { traceId, pagination? }, code, message, data }`, camelCase, mensajes en español, fechas ISO 8601 UTC, `null` en campos sin valor y logs JSON con `traceId`. **Donde este plan diga Problem Details, `ProblemDetails` o `toProblem`, aplica el sobre de ese documento** (decisión del owner, 2026-12-16).
- Conventional Commits en inglés con scope (`api`, `web`, `infra`, `repo`, `ci`, `docs`). Una rama por issue (`<type>/<issue>-<slug>`) y un PR con `Closes #<issue>`, integrado con merge commit (sin squash).
- UI y docs en español; código, identificadores y commits en inglés.
- Tarifas por defecto: `BASE_FEE_IN_CENTS=300000` (COP 3.000) y `DELIVERY_FEE_IN_CENTS=1000000` (COP 10.000). Cantidad por compra: 1 a 5, sin superar el stock.
- Mínimo de viewport: 320 px de ancho; referencia iPhone SE (375×667).

## Foco de revisión

1. **Doble clic en "Pagar" o refresh justo después de pagar:** no se debe cobrar dos veces. Se cubre con la `Idempotency-Key` persistida y el botón deshabilitado mientras se envía (tareas 10 y 21).
2. **Dos compradores y una sola unidad:** exactamente uno reserva y el otro recibe 409 `OUT_OF_STOCK` (prueba de concurrencia en la tarea 7).
3. **Refresh en la pantalla de resultado con la transacción `PENDING`:** el polling se reanuda; después de 60 s se muestra "pago en verificación" con la referencia, nunca un error falso (tarea 21).
4. **Contenido largo a 320 px** (nombre del producto, dirección, email): nada se sale del contenedor (stories `LongContent` en la tarea 20 y `overflow-wrap: anywhere` en los tokens de texto).
5. **Tarjeta pegada con espacios o guiones, fecha vencida, Amex u otra marca:** se normaliza el número, se rechaza la fecha pasada y solo se acepta VISA o Mastercard, con el mensaje "Solo aceptamos VISA y Mastercard" (tareas 15 y 20).

---

## Tarea 0 (coordinador, no es issue): bootstrap de GitHub

- [ ] Crear el repo: `gh repo create card-checkout --public --source . --remote origin --push`
- [ ] Guardar la lista de términos protegidos como secreto: `gh secret set GUARD_TERMS < .local/guard-terms.txt`
- [ ] Crear las etiquetas `area:api`, `area:web`, `area:infra`, `area:repo`, `type:feat`, `type:test`, `type:chore`, `type:docs` y `type:ci`, y un milestone por slice (S0–S5, tabla de abajo).
- [x] Tablero GitHub Project `card-checkout` (#4, público, enlazado al repo, columnas Todo / In Progress / Done). Cada issue nueva se agrega con `gh project item-add 4 --owner ilemarandrade --url <issue-url>`; al abrir su PR pasa a _In Progress_ y al hacer merge a _Done_.
- [ ] **Las issues se crean de a una, al empezar cada parte**, con `gh issue create`. Una tarea partida entre slices genera una issue por slice, con solo la parte de ese slice. Cada issue lleva el contexto, los archivos, las interfaces, los criterios de aceptación (los tests) y un enlace a la tarea del plan.
- [x] Rama `qa` creada desde `main` (ambiente QA). Las ramas de trabajo salen de `qa` y sus PR van hacia `qa`; `qa` → `main` es el release a producción.
- [ ] Proteger `qa` y `main`: lo hace la tarea 28, paso 7.

Cada tarea indica **Agente**, **Etiquetas** y **Slice**.

---

### Tarea 1: Monorepo y herramientas de calidad

**Agente:** infra-builder · **Etiquetas:** area:repo, type:chore · **Slice:** S0

**Archivos:**

- Crear: `package.json` (raíz: `"private": true`, `"workspaces": ["apps/*","infra","scripts/*"]`, `"engines": {"node": ">=22 <23"}`)
- Crear: `.nvmrc` (`22`), `.gitattributes` (`* text=auto eol=lf`), `.editorconfig`
- Crear: `eslint.config.mjs` (base TS, `import/order`, `eslint-config-prettier`), `.prettierrc.json` (`singleQuote: true, semi: true, printWidth: 100, trailingComma: "all"`), `.prettierignore`
- Crear: `commitlint.config.cjs` (`@commitlint/config-conventional`; `scope-enum`: api, web, infra, repo, ci, docs, deps)
- Crear: `.husky/pre-commit` (`npx lint-staged`), `.husky/commit-msg` (`npx --no -- commitlint --edit "$1"`), `lint-staged` en el `package.json` raíz (`*.{ts,tsx,mjs,cjs}` → `eslint --fix`, `prettier --write`; `*.{json,md,css,yml}` → `prettier --write`)
- Crear: `.env.example` con todas las variables de las tareas 5, 8, 14 y 22 sin valores

**Interfaces:**

- Produce: scripts raíz `lint`, `format`, `typecheck`, `test` y `test:cov` que delegan a los workspaces (hoy `pnpm -r --if-present run <x>`).

- [ ] **Paso 1:** `git add --renormalize .` después de crear `.gitattributes`, para normalizar los finales de línea.
- [ ] **Paso 2:** verificar commitlint. `echo "bad message" | pnpm exec commitlint` → código ≠ 0; `echo "chore(repo): set up tooling" | pnpm exec commitlint` → código 0.
- [ ] **Paso 3:** verificar Prettier. `pnpm exec prettier --check .` → sin diferencias.
- [ ] **Paso 4:** commit `chore(repo): set up workspaces, lint, prettier, husky and commitlint` (luego migrado a pnpm, #37).

### Tarea 2: Guardián de contenido (términos protegidos) y gitleaks

Partida en dos issues según urgencia (decisión del usuario).

#### 2a (#6): hooks de commit — hecha

**Agente:** infra-builder · **Etiquetas:** area:repo, type:feat · **Slice:** S0

- `scripts/content-guard` (`node --test "test/*.test.mjs"`):
  - `loadTerms({ env, cwd }): string[]`: lee `GUARD_TERMS` y, si no está, `.local/guard-terms.txt`. Falla cerrado con `GuardConfigError`.
  - `scanText(text, terms): Array<{ termIndex; line }>` (sin distinguir mayúsculas; índices desde 1).
  - `redact(location, terms)` y `formatFinding(finding, location, terms)`: la salida nunca contiene el término, ni siquiera dentro de una ruta.
  - `stagedSources()` (contenido y ruta de cada archivo staged; los binarios se omiten) y `messageSource(file)`.
  - CLI `--staged | --message <file>`, con código 1 si hay hallazgos y 2 si falta configuración.
- Hooks: `pre-commit` corre `--staged` antes de lint-staged, y `commit-msg` corre `--message "$1"` antes de commitlint.
- Verificado:
  - 9 pruebas.
  - Un commit real queda bloqueado cuando el término está en el contenido, en el nombre del archivo o en el mensaje.
  - Sin lista de términos, la CLI sale con código 2.

#### 2b (#7): historial, GitHub y gitleaks (justo antes de la tarea 4)

**Agente:** infra-builder · **Etiquetas:** area:repo, type:feat · **Slice:** S0

**Archivos:**

- Modificar: `scripts/content-guard/src/sources.mjs` y `src/cli.mjs` (modos nuevos)
- Prueba: `scripts/content-guard/test/sources.test.mjs` (con un repo git temporal y un `gh` simulado)
- Modificar: `.husky/pre-commit` (agrega gitleaks solo si está instalado; si no, avisa y sigue: el bloqueo real lo hace el CI. Local: `winget install Gitleaks.Gitleaks`, ≥ 8.19)
- Crear: `.gitleaks.toml` (extiende las reglas por defecto y agrega reglas para llaves con prefijo `pub_`, `prv_`, `*_events_*` e `*_integrity_*` del proveedor)

**Interfaces (producidas):**

- `historySources({ run })`: mensajes de todos los commits, líneas agregadas por commit y archivo (`git log --all -p`), rutas históricas (incluidas las borradas) y nombres de ramas y tags.
- `githubSources({ run, repo })`: `gh api --paginate --slurp` sobre issues y PRs, comentarios, comentarios de revisión, reviews, etiquetas, milestones, releases, y la descripción, homepage y topics del repo. Si `gh` falla, la CLI sale con código 2.
- CLI `--history | --github`.

- [ ] **Paso 1: tests que fallan.**
  - Un repo temporal con el término en un commit viejo → `--history` sale con código 1.
  - Una rama con el término en el nombre → `--history` sale con código 1 y la rama se muestra redactada.
  - Una salida de `gh` simulada con el término en el título de una issue → `--github` sale con código 1.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** una llave con formato del proveedor en un archivo staged → gitleaks bloquea el commit.
- [ ] **Paso 6:** commit `feat(repo): add history and github scans plus gitleaks`.

### Tarea 3: Contexto para la IA: CLAUDE.md, agentes, skills y plantillas de GitHub

**Agente:** infra-builder · **Etiquetas:** area:repo, type:docs · **Slice:** S0

**Archivos:**

- Crear: `CLAUDE.md` (raíz). Contenido:
  - Propósito en 3 líneas y enlace al spec y al plan.
  - Restricciones globales de este plan.
  - Mapa del monorepo y comandos (`pnpm lint|typecheck|test:cov`, `pnpm rubric`).
  - Flujo issue → rama → PR.
  - Definición de terminado: tests, lint y typecheck en verde, cobertura ≥ 85, `content-guard --staged` limpio, sin regresiones en `rubric-check`.
  - Uso de graphify (`/graphify` después de cada hito; la salida no se versiona).
- Crear: `apps/api/CLAUDE.md` (capas, regla de imports, ROP con ejemplo de 5 líneas, tabla de mapeo de errores de la tarea 12, cómo probar cada capa) y `apps/web/CLAUDE.md` (niveles atómicos y qué puede importar cada uno, solo tokens CSS, lista blanca de persistencia de la tarea 19, toda pieza con story).
- Crear: `.claude/agents/api-builder.md`, `web-builder.md`, `infra-builder.md`, `code-reviewer.md` y `rubric-auditor.md`, con frontmatter `name`, `description` y `tools` según la tabla §9.2 del spec. `code-reviewer` y `rubric-auditor` solo tienen `Read, Grep, Glob, Bash`.
- Crear: `.claude/skills/issue-workflow/SKILL.md`. Pasos:
  1. `gh issue view <n>`.
  2. Crear la rama `<type>/<n>-<slug>`.
  3. Hacer TDD por pasos.
  4. Correr lint, typecheck y `test:cov`.
  5. `superpowers:requesting-code-review` con el agente `code-reviewer`.
  6. `gh pr create --fill` con la plantilla y `Closes #<n>`.
- Crear: `.claude/settings.json` (permite `pnpm *`, `git *` y `gh issue|pr *`).
- Crear: `.github/ISSUE_TEMPLATE/feature.yml` (contexto, criterios de aceptación, fuera de alcance, área), `.github/ISSUE_TEMPLATE/bug.yml`, `.github/pull_request_template.md` (Qué / Por qué / Cómo se probó / Checklist: tests, cobertura, lint, content-guard, story si aplica, Swagger si aplica, `Closes #`).

- [ ] **Paso 1:** verificar el frontmatter. `node -e "for (const f of require('fs').readdirSync('.claude/agents')) { const t = require('fs').readFileSync('.claude/agents/'+f,'utf8'); if (!/^---\nname: .+\ndescription: .+/m.test(t)) throw f }"` termina sin error.
- [ ] **Paso 2:** `node scripts/content-guard/src/cli.mjs --staged` → código 0.
- [ ] **Paso 3:** commit `docs(repo): add claude context, agents, skills and github templates`.

### Tarea 4: CI y worker programado del guardián

**Agente:** infra-builder · **Etiquetas:** area:repo, type:ci · **Slice:** S0

**Archivos:**

- Crear: `.github/workflows/ci.yml`: job `verify` en `pull_request` y en `push` a `main`.
  - Servicio `postgres:16` (para la tarea 7).
  - Pasos: `pnpm/action-setup` + `setup-node` (`.nvmrc`, cache pnpm) → `pnpm install --frozen-lockfile` → `pnpm lint` → `pnpm typecheck` → `pnpm test:cov` → `pnpm build` → `gitleaks/gitleaks-action@v2` → `node scripts/content-guard/src/cli.mjs --history` con `GUARD_TERMS: ${{ secrets.GUARD_TERMS }}`.
  - La tarea 24 agrega el paso `pnpm rubric --offline`.
- Crear: `.github/workflows/content-guard.yml`.
  - Disparadores: `schedule: cron '0 */6 * * *'`, `issues` (opened, edited), `issue_comment`, `pull_request` (opened, edited, synchronize) y `workflow_dispatch`.
  - Job `content-guard` corre `--history` y `--github` con `GH_TOKEN: ${{ github.token }}` y `GUARD_TERMS` desde el secreto.
  - Permisos `contents: read`, `issues: read`, `pull-requests: read`.

- [ ] **Paso 1:** abrir el PR de esta tarea. Ambos workflows deben quedar en verde en el PR.
- [ ] **Paso 2:** `gh workflow run content-guard.yml`, y luego `gh run list -w content-guard.yml -L 1` → `completed success`.
- [ ] **Paso 3:** commit `ci: add verify pipeline and scheduled content guard`.
- [ ] **Paso 4 (coordinador):** proteger `main` (tarea 0, último paso).

### Tarea 28: Flujo de ramas `qa` → `main` y automatización del tablero

**Agente:** infra-builder · **Etiquetas:** area:repo, type:ci · **Slice:** S0

**Prerrequisitos del usuario:**

1. Crear un token personal clásico con permiso `project` (y `repo`).
2. Guardarlo como secreto: `gh secret set PROJECT_TOKEN`.

**Archivos:**

- Crear: `scripts/project-status/package.json` (`"type": "module"`, `"test": "node --test"`), `src/linked-issues.mjs`, `src/transitions.mjs`, `src/board.mjs` (GraphQL de Projects v2 con `PROJECT_TOKEN`), `src/cli.mjs`
- Prueba: `scripts/project-status/test/linked-issues.test.mjs`, `test/transitions.test.mjs`
- Crear: `.github/workflows/project-status.yml`, con estos disparadores:
  - `issues: opened` → `--on-issue-opened`.
  - `pull_request: opened, reopened` con base `qa` → `--on-pr-opened`.
  - `workflow_run` de `deploy-qa` → `--on-qa-deployed` (ver #27).
  - `push` a `main` → `--on-release`.

  Las tareas 29 y 22 cambian los dos últimos por `workflow_run` de `deploy-qa` y `deploy-production` (con `conclusion == 'success'`), para que el status cambie **después** del despliegue.

- Modificar: `.github/workflows/ci.yml` (job `branch-policy`: un PR hacia `main` solo pasa si su head es `qa` o `hotfix/*`)
- Modificar: `.claude/skills/issue-workflow/SKILL.md` (rama desde `qa`, `gh pr create --base qa`), `CLAUDE.md` (sección de flujo de ramas y ambientes), `.github/pull_request_template.md` (recordatorio de que la base es `qa`)

**Interfaces (producidas):**

- `parseLinkedIssues(body: string): number[]`: palabras `close|closes|closed|fix|fixes|fixed|resolve|resolves|resolved` seguidas de `#N`, sin distinguir mayúsculas, sin duplicados y en orden de aparición.
- `statusFor(event: { type: 'issue_opened' | 'pr_opened' | 'merged_to_qa' | 'release'; baseRef?: string }): 'Todo' | 'In Progress' | 'QA' | 'Done' | null`. `pr_opened` con base distinta de `qa` → `null`.
- `selectReleasedIssues(items: Array<{ issue: number; status: string; mergeSha: string }>, isAncestor: (sha: string) => boolean): number[]`: solo los ítems en `QA` cuyo merge ya está en `main`.
- CLI: `--on-issue-opened <n>`, `--on-pr-opened <pr>`, `--on-merged-to-qa <sha>` (busca el PR del merge commit con `gh api repos/{repo}/commits/{sha}/pulls`) y `--on-release <sha>` (además cierra cada issue con el comentario `Desplegado en producción (<sha corto>).`).

- [ ] **Paso 1 (coordinador):** dejar las opciones del campo Status del Project #4 en `Todo`, `In Progress`, `QA` y `Done`, con la mutación GraphQL `updateProjectV2Field`.
- [ ] **Paso 2: tests que fallan.**
  - `parseLinkedIssues('Closes #3 and fixes #12, refs #9. closes #3')` → `[3, 12]`.
  - `statusFor({ type: 'pr_opened', baseRef: 'qa' })` → `'In Progress'`, y con `baseRef: 'main'` → `null`.
  - `statusFor({ type: 'release' })` → `'Done'`.
  - `selectReleasedIssues([{ issue: 3, status: 'QA', mergeSha: 'a' }, { issue: 4, status: 'QA', mergeSha: 'b' }, { issue: 5, status: 'In Progress', mergeSha: 'c' }], (s) => s !== 'b')` → `[3]`.
- [ ] **Paso 3:** `pnpm --filter ./scripts/project-status test` → FAIL. **Paso 4:** implementar. **Paso 5:** → PASS.
- [ ] **Paso 6:** verificación real. Crear una issue de prueba y verla en Todo. Abrir un PR hacia `qa` con `Closes #<n>` y verla en In Progress. Hacer merge a `qa` y verla en QA. Abrir el PR de release `qa` → `main` y hacer merge: la issue queda en Done y cerrada. Un PR de `feat/x` hacia `main` falla el check `branch-policy`.
- [ ] **Paso 7 (coordinador):** proteger `qa` y `main` (PR obligatorio y los checks `ci / verify`, `ci / branch-policy` y `content-guard`).
- [ ] **Paso 8:** commit `ci: add qa to main branch flow and project board automation`.

### Tarea 5: Esqueleto de la API (Nest, configuración validada, health)

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S0

**Archivos:**

- Crear: `apps/api/` (Nest CLI con `--strict`, sin la carpeta `test/` por defecto), `apps/api/jest.config.ts` (`ts-jest`, `coverageThreshold` 85, `collectCoverageFrom: ['src/**/*.ts','!src/main.ts','!src/**/*.module.ts']`), `apps/api/eslint.config.mjs` (extiende la raíz más `import/no-restricted-paths` con zonas por funcionalidad `src/*/domain` ← `src/*/{application,infrastructure,interfaces}`, `src/*/application` ← `src/*/{infrastructure,interfaces}` y patrones prohibidos `@nestjs/*` y `@prisma/*` dentro de `src/*/domain` y `src/*/application`; ver #108)
- Crear: `apps/api/src/shared/infrastructure/config/env.ts`, `apps/api/src/shared/interfaces/http/health.controller.ts`, `apps/api/src/app.module.ts`, `apps/api/src/main.ts` (prefijo global `api`)
- Crear: `docker-compose.yml` (raíz: `postgres:16`, puerto 5432, db `card_checkout`)
- Prueba: `apps/api/src/shared/infrastructure/config/env.spec.ts`, `apps/api/src/shared/interfaces/http/health.controller.spec.ts`

**Interfaces:**

- Produce: `parseEnv(raw: NodeJS.ProcessEnv): AppConfig` (zod). Lanza un error que lista **solo los nombres** de las variables inválidas o faltantes, nunca sus valores. `AppConfig = { port: number; databaseUrl: string; corsOrigin: string; baseFeeInCents: number; deliveryFeeInCents: number; paymentProvider: { apiUrl: string; publicKey: string; privateKey: string; integritySecret: string; timeoutMs: number } }`. Valores por defecto: `port 3000`, `timeoutMs 8000` y las tarifas de las restricciones globales.
- Produce: el token de inyección `APP_CONFIG`.
- Produce: `GET /api/health` → `200 { status: 'ok' }`.

- [ ] **Paso 1: tests que fallan.**
  - `parseEnv({})` lanza un error cuyo mensaje contiene `DATABASE_URL` y `PAYMENT_PROVIDER_PRIVATE_KEY` y **no** contiene ningún valor.
  - Un env válido devuelve `baseFeeInCents === 300000`.
  - Con supertest, `GET /api/health` → 200 `{ status: 'ok' }`.
- [ ] **Paso 2:** `pnpm --filter api test` → FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `pnpm --filter api test:cov` → PASS con un umbral ≥ 85.
- [ ] **Paso 5:** commit `feat(api): scaffold nest app with validated config and health endpoint`.

### Tarea 6: Núcleo del dominio: Result, Money, entidades, errores y puertos

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S1

> Desviación del spec: `Result` vive en `shared/domain/result.ts`, y no en `application/shared`, porque las entidades también lo devuelven y `domain` no puede importar `application`.
>
> En S1 (#75) se hizo la parte de producto: `Result`, `Money`, `DomainError`, `Product` y `ProductRepository` (con `findPage`). Lo de transacción, cliente y entrega se crea en S3–S4, cada pieza en su funcionalidad.

**Archivos:**

- Crear (hecho en S1): `apps/api/src/shared/domain/{result,money,domain-error}.ts`, `apps/api/src/product/domain/{product,product-repository}.ts`
- Crear (S3–S4): `apps/api/src/transaction/domain/{transaction,transaction-status,transaction-repository,stock-repository,unit-of-work}.ts`, `apps/api/src/customer/domain/{customer,customer-repository}.ts`, `apps/api/src/delivery/domain/{delivery,delivery-repository}.ts`, `apps/api/src/payment/domain/payment-gateway.ts` (puerto + token `PAYMENT_GATEWAY`), `apps/api/src/shared/domain/{clock,id-generator}.ts`
- Cada puerto lleva su token `Symbol` junto a la interfaz (`apps/api/CLAUDE.md`).
- Prueba: `*.spec.ts` junto a cada archivo

**Interfaces (producidas):**

```ts
// shared/domain/result.ts
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
ok<T>(value: T): Result<T, never>;  err<E>(error: E): Result<never, E>;
map, mapErr, andThen(r, fn: (v) => Result), andThenAsync(r | Promise<r>, fn: (v) => Promise<Result>|Result): Promise<Result>,
match(r, { ok: (v) => X, err: (e) => X }): X;  combine(results[]): Result<T[], E>

// shared/domain/domain-error.ts
type DomainErrorCode = 'VALIDATION' | 'PRODUCT_NOT_FOUND' | 'TRANSACTION_NOT_FOUND' | 'CUSTOMER_NOT_FOUND'
  | 'DELIVERY_NOT_FOUND' | 'OUT_OF_STOCK' | 'IDEMPOTENCY_CONFLICT' | 'INVALID_TRANSITION'
  | 'PAYMENT_REJECTED' | 'PAYMENT_PROVIDER_UNAVAILABLE';
interface DomainError { code: DomainErrorCode; message: string; details?: Record<string, unknown> }
// fábricas: productNotFound(id), outOfStock(productId, requested, available), ...

// shared/domain/money.ts — solo COP
class Money { static ofCents(c: number): Result<Money, DomainError> /* entero ≥ 0 */; add(m): Money; times(q: number): Money; readonly cents: number }

type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
type FinalStatus = Exclude<TransactionStatus, 'PENDING'>;
type CardBrand = 'VISA' | 'MASTERCARD';

// entities (inmutables; los métodos devuelven una copia nueva)
Product { id, name, description, priceInCents, currency: 'COP', stock, imageUrl }
Customer { id, fullName, email, phone }
Transaction { id, reference, productId, customerId, quantity, amounts: { productInCents, baseFeeInCents, deliveryFeeInCents, totalInCents },
  installments, status, providerTransactionId: string | null, cardBrand, cardLast4, idempotencyKey, requestHash, createdAt, updatedAt;
  resolve(status: FinalStatus, now: Date): Result<Transaction, DomainError>   // solo desde PENDING; si no, INVALID_TRANSITION
  attachProviderId(id: string): Transaction }
Delivery { id, transactionId, customerId, addressLine, city, region, status: 'PENDING'|'ASSIGNED'|'CANCELLED';
  assign(): Result<Delivery, DomainError>; cancel(): Result<Delivery, DomainError> }   // solo desde PENDING
calculateAmounts(priceInCents, quantity, baseFeeInCents, deliveryFeeInCents): Transaction['amounts']

// puertos (cada uno en el domain/ de su funcionalidad)
ProductRepository { findPage({ page, limit }): Promise<{ items: Product[]; total: number }>; findById(id): Promise<Product | null> }   // hecho en S1
TransactionRepository { findById(id); findByIdempotencyKey(key); findPendingOlderThan(date: Date): Promise<Transaction[]>; save(t): Promise<void>;
  resolveIfPending(id, status: FinalStatus, now: Date): Promise<boolean> }   // UPDATE ... WHERE status = 'PENDING'; true si afectó 1 fila
CustomerRepository { findById(id); upsertByEmail(c: Omit<Customer,'id'>): Promise<Customer> }   // si el email existe, actualiza fullName y phone
DeliveryRepository { findById(id); findByTransactionId(id); save(d): Promise<void> }
StockRepository { reserve(productId, qty): Promise<boolean>; release(productId, qty): Promise<void> }
UnitOfWork { run<T>(work: (r: { products: ProductRepository; stock: StockRepository; customers: CustomerRepository;
  transactions: TransactionRepository; deliveries: DeliveryRepository }) => Promise<Result<T, DomainError>>): Promise<Result<T, DomainError>> } // rollback si es err
PaymentGateway {
  getAcceptance(): Promise<Result<Acceptance, DomainError>>;
  createCardPayment(i: CardPaymentInput): Promise<Result<ProviderPayment, DomainError>>;   // PAYMENT_REJECTED | PAYMENT_PROVIDER_UNAVAILABLE
  getPayment(providerId): Promise<Result<ProviderPayment, DomainError>>;
  findPaymentByReference(reference): Promise<Result<ProviderPayment | null, DomainError>> }
Acceptance { acceptanceToken, acceptancePermalink, personalDataAuthToken, personalDataPermalink }
CardPaymentInput { reference, amountInCents, currency: 'COP', customerEmail, cardToken, installments, acceptanceToken, personalDataAuthToken }
ProviderPayment { providerTransactionId: string; status: TransactionStatus }
Clock { now(): Date }   IdGenerator { uuid(): string }
```

- [ ] **Paso 1: tests que fallan.**
  - `andThen(err(e), fn)` no llama a `fn` y devuelve `err(e)`.
  - `andThenAsync(Promise.resolve(ok(1)), v => ok(v + 1))` → `ok(2)`.
  - `combine([ok(1), err('x'), err('y')])` → `err('x')`.
  - `Money.ofCents(-1)` y `Money.ofCents(1.5)` → `err(VALIDATION)`.
  - `calculateAmounts(5000000, 2, 300000, 1000000)` → `{ productInCents: 10000000, baseFeeInCents: 300000, deliveryFeeInCents: 1000000, totalInCents: 11300000 }`.
  - Una transacción `PENDING` con `.resolve('APPROVED')` → `ok` con el status `APPROVED`; resolverla otra vez → `err` con code `INVALID_TRANSITION`.
  - `delivery.assign()` después de `cancel()` → `INVALID_TRANSITION`.
- [ ] **Paso 2:** `pnpm --filter api exec jest src/shared/domain src/product/domain` → FAIL.
- [ ] **Paso 3:** implementar. Las entidades son clases con constructor privado y `static create(props)`.
- [ ] **Paso 4:** la misma prueba → PASS; `pnpm --filter api lint` → sin violaciones de capa.
- [ ] **Paso 5:** commit `feat(api): add domain core with result type, money, entities and ports`.

### Tarea 14: Esqueleto web, tokens del sistema de diseño y Storybook

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S0

**Archivos:**

- Crear: `apps/web/` (Vite react-ts), `apps/web/jest.config.ts` (`testEnvironment: 'jsdom'`, transform con `babel-jest` + presets env/react/ts, `moduleNameMapper` de `\.module\.css$` a `identity-obj-proxy` y de assets a un stub, `setupFilesAfterEnv` con `@testing-library/jest-dom`, umbral de cobertura 85, exclusiones de las restricciones globales)
- Crear: `apps/web/src/shared/design-system/theme.css` (tema de Tailwind v4: `@import "tailwindcss"`, `@theme` con los grupos por defecto reiniciados con `initial` y solo nuestros tokens, `:root` con `--z-*` y `--duration-*`, `@layer base`; el reset es el preflight de Tailwind), plugin `@tailwindcss/vite` en `vite.config.ts`, `prettier-plugin-tailwindcss` en `.prettierrc.json` y reglas `no-restricted-syntax` de ESLint (sin valores arbitrarios `[...]` ni `style` en línea fuera de `src/shared/design-system/`)
- Crear: `apps/web/src/app/router.tsx` (rutas `/`, `/checkout/summary` y `/checkout/result` con páginas placeholder), `apps/web/src/App.tsx`, `apps/web/src/main.tsx`
- Crear: `apps/web/.storybook/main.ts` (`@storybook/react-vite`, addons essentials, a11y e interactions), `.storybook/preview.ts` (importa `theme.css`; viewport por defecto iPhone SE de 375×667 y uno de 320 px), `apps/web/src/shared/design-system/Foundations.mdx`
- Prueba: `apps/web/src/App.spec.tsx`

**Tokens (nombres del tema de Tailwind v4; los valores salen del sistema de diseño aprobado):** `--color-primary-{50,100,500,600,700}`, `--color-accent-500`, `--color-neutral-{0,50,100,300,500,700,900}`, `--color-success-500`, `--color-danger-500`, `--color-warning-500`, `--font-base`, `--text-{xs,sm,md,lg,xl,2xl}` (con `--text-*--line-height`), `--font-weight-{regular,medium,bold}`, `--leading-{tight,base}`, `--spacing` (token base), `--radius-{sm,md,lg,pill}`, `--shadow-{sm,md,lg}`, `--breakpoint-{tablet,desktop}` (`48rem` y `64rem`), y en `:root` `--z-{backdrop,modal,toast}` y `--duration-{fast,base}`.

- [ ] **Paso 1:** test que falla. Renderizar `<App />` dentro de `MemoryRouter` en `/` muestra el landmark `main`.
- [ ] **Paso 2:** `pnpm --filter web test` → FAIL. **Paso 3:** implementar. **Paso 4:** → PASS.
- [ ] **Paso 5:** `pnpm --filter web build-storybook` → termina sin errores; la página Foundations muestra las muestras de los tokens.
- [ ] **Paso 6 (coordinador):** publicar un artifact privado de vista previa (los tokens y los átomos más simples, con nombres neutrales) y **esperar la aprobación del usuario** antes de la tarea 16. Esto no bloquea las tareas 15, 18 y 19.
- [ ] **Paso 7:** commit `feat(web): scaffold spa with design tokens, router and storybook`.

### Tarea 15: Utilidades de tarjeta y formato

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S2

**Archivos:**

- Crear: `apps/web/src/shared/lib/card/{card.ts,card.spec.ts,index.ts}` (`formatCOP` ya existe en `shared/lib/format-cop/`, hecho en S1)
- Errores: las funciones devuelven booleanos; los textos de error son los del artifact de Vistas (spec §6.7) y viven en los esquemas zod de `checkout/`.

**Interfaces (producidas):**
`normalizeCardNumber(raw: string): string` (solo dígitos) · `isValidLuhn(digits: string): boolean` · `detectCardBrand(digits: string): 'VISA' | 'MASTERCARD' | 'UNKNOWN'` (VISA `^4`; MASTERCARD `^5[1-5]` o `^2(2[2-9][1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720)`) · `formatCardNumber(raw: string): string` (grupos de 4, máximo 19 dígitos) · `isValidExpiry(month: number, year2: number, now: Date): boolean` (vigente hasta el último día del mes) · `isValidCvc(cvc: string): boolean` (3 o 4 dígitos) · `isValidCoMobile(raw: string): boolean` (10 dígitos que empiezan por 3, ignorando espacios).

- [ ] **Paso 1: tests que fallan.**
  - `normalizeCardNumber('4242-4242 4242 4242')` → `'4242424242424242'`.
  - `isValidLuhn('4242424242424242')` es true y `isValidLuhn('4242424242424241')` es false.
  - `detectCardBrand('5555555555554444')` → `'MASTERCARD'`; `('2223000048400011')` → `'MASTERCARD'`; `('378282246310005')` → `'UNKNOWN'`.
  - `formatCardNumber('42424242')` → `'4242 4242'`.
  - `isValidExpiry(12, 26, new Date('2026-12-31'))` es true y `isValidExpiry(11, 26, new Date('2026-12-01'))` es false.
  - `isValidCoMobile('300 123 4567')` es true; `isValidCoMobile('2001234567')` y `isValidCoMobile('30012345')` son false.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** `pnpm --filter web exec jest src/shared/lib/card` → PASS.
- [ ] **Paso 5:** commit `feat(web): add card validation and currency formatting utilities`.

---

### Tarea 29: Ambiente QA (Railway + Cloudflare Pages)

**Agente:** infra-builder · **Etiquetas:** area:infra, type:ci · **Slice:** S0 (requiere las tareas 5 y 14)

**Prerrequisitos del usuario:**

1. Cuenta de Railway con el proyecto `card-checkout-qa`: servicio `api` vacío y servicio Postgres 16. El token del proyecto va en el secreto `RAILWAY_TOKEN`.
2. Cuenta de Cloudflare con el proyecto de Pages `card-checkout-web` (direct upload). Un token con permiso _Pages: Edit_ y el account id van en los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`.
3. GitHub Environment `qa` con esos secretos y los `PAYMENT_PROVIDER_*` y `VITE_PAYMENT_PROVIDER_*`.
4. En Railway, las variables del servicio `api` (`DATABASE_URL` referenciando a Postgres, `PAYMENT_PROVIDER_*`, tarifas). En Pages, la variable `QA_API_ORIGIN` con la URL pública de Railway.

**Archivos:**

- Crear: `apps/api/railway.json` (`build.builder: "DOCKERFILE"`, `deploy.healthcheckPath: "/api/health"`)
- Crear: `apps/web/functions/api/[[path]].ts`: Pages Function que reenvía la petición a `${env.QA_API_ORIGIN}/api/<path>?<query>` con el mismo método, los headers (sin `host`) y el cuerpo, y devuelve la respuesta tal cual. Si falta `QA_API_ORIGIN`, responde 500 con el sobre de `docs/api/conventions.md` y `code: 'PROXY_NOT_CONFIGURED'` (migrado al sobre en #81).
- Crear: `apps/web/public/_headers` (`/*` con HSTS, CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`, con los mismos valores de la tarea 22; el origen del proveedor en `connect-src` lo reemplaza el workflow con `sed` en el build)
- Crear: `.github/workflows/deploy-qa.yml` (`push` a `qa`, `environment: qa`):
  - Job `web`: `pnpm install --frozen-lockfile` → `pnpm --filter web build` → `pnpm exec wrangler pages deploy dist --project-name card-checkout-web --branch qa`.
  - Job `api`: `pnpm dlx @railway/cli@4.68.0 up --service api --ci` desde `apps/api`.
- Modificar: `.github/workflows/project-status.yml` (el status QA pasa a dispararse con `workflow_run` de `deploy-qa`)
- Crear: `docs/adr/0006-qa-environment-off-aws.md`
- Prueba: `apps/web/functions/api/proxy.spec.ts` (con `@jest-environment node`)

- [ ] **Paso 1: tests que fallan.**
  - `GET /api/products?x=1` llama a `fetch` con `https://qa.example/api/products?x=1` y el método GET.
  - `POST` con cuerpo JSON lo reenvía con el mismo cuerpo y `content-type`.
  - El status y el cuerpo de la respuesta de origen se devuelven sin cambios (por ejemplo, un 409 con el sobre).
  - Sin `QA_API_ORIGIN` responde 500 con el sobre y `code: 'PROXY_NOT_CONFIGURED'` (migrado al sobre en #81).
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** merge a `qa`, y luego `curl -s https://<proyecto>.pages.dev/api/health` → `{"status":"ok"}`. `curl -sI https://<proyecto>.pages.dev/` incluye `strict-transport-security` y `content-security-policy`. La issue queda en QA en el tablero.
- [ ] **Paso 6:** commit `ci(infra): deploy qa environment to railway and cloudflare pages`.

### Tarea 30: Docker local y imagen de producción de la API (#10)

- `resolveDatabaseUrl` arma `DATABASE_URL` desde `DB_*` (SSL por defecto) y `parseEnv` lo usa.
- `apps/api/Dockerfile` multi-stage desde la raíz del monorepo; `prod` es la última etapa.
- `docker-compose.yml` con `db`, `api` (target `dev`), `web` y el perfil `prod-like`.
- Job `docker` en `ci.yml`: usuario no root, sin `.env`/`.local`/pruebas en la imagen, `/api/health` 200.

### Tarea 22: Infraestructura AWS (CDK) y despliegue esqueleto (primero del día)

**Agente:** infra-builder · **Etiquetas:** area:infra, type:feat · **Slice:** S0

**Prerrequisitos del usuario (no los hace el agente):**

1. Crear la cuenta de AWS.
2. Alerta de presupuesto de USD 20.
3. Usuario IAM o SSO para la CLI.
4. Instalar AWS CLI v2 (`winget install Amazon.AWSCLI`) y `aws configure sso` (o con llaves).
5. `pnpm --filter infra exec cdk bootstrap aws://<cuenta>/us-east-2` (no `us-east-1`: la política de la organización niega allí los servicios de carga).

**Archivos:**

- Crear: `apps/api/Dockerfile` (multi-stage `node:22-alpine`; usuario no root; `ENTRYPOINT ["/entrypoint.sh"]`, que corre `prisma migrate deploy`, el seed compilado y `node dist/main.js` (#77)), `apps/api/.dockerignore`
- Crear: `infra/package.json`, `infra/cdk.json`, `infra/bin/app.ts`, `infra/lib/card-checkout-stack.ts`, `infra/lib/constructs/{network,database,api-service,web-distribution}.ts`
- Crear: `infra/scripts/set-provider-secret.cli.ts` (con `ts-node`; lee `.env` y ejecuta `aws secretsmanager put-secret-value` sobre `card-checkout/payment-provider` con `{ publicKey, privateKey, integritySecret, apiUrl }`), `infra/scripts/deploy-web.cli.ts` (`pnpm --filter ./apps/web build` con `VITE_*` desde `.env` → `aws s3 sync dist s3://<bucket> --delete` → invalidación de CloudFront; lee los outputs del stack)
- Prueba: `infra/test/card-checkout-stack.spec.ts` (`aws-cdk-lib/assertions`)

**Interfaces:**

- Consume: `GET /api/health` (tarea 5) para el health check del target group.
- Produce: los outputs del stack `DistributionDomainName`, `WebBucketName`, `DistributionId`, `ApiServiceName` y `ProviderSecretArn`.
- Lee del env en el `synth`: `PAYMENT_PROVIDER_ORIGIN` (para el `connect-src` del CSP). `cdk.context.json` está en `.gitignore`.

Recursos (según §7 del spec):

- VPC con 2 AZ, `natGateways: 0`, subredes `PUBLIC` y `PRIVATE_ISOLATED`.
- RDS `postgres16` `t4g.micro`, `publiclyAccessible: false`, credenciales generadas.
- Fargate 256/512 con `assignPublicIp: true`, imagen `ContainerImage.fromAsset('../apps/api')` y secretos de RDS y del proveedor como `ecs.Secret`.
- ALB cuyo SG solo acepta la prefix list administrada `com.amazonaws.global.cloudfront.origin-facing`, más un listener rule con el header `X-Origin-Verify` (valor aleatorio en un Secret).
- Bucket S3 privado con OAC.
- CloudFront: default → S3; `/api/*` → ALB (`CachePolicy.CACHING_DISABLED`, `OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER`); sin `errorResponses`: el fallback de la SPA lo hace la CloudFront Function `infra/lib/functions/spa-rewrite.js` (viewer-request, solo en el behavior por defecto), porque `errorResponses` afectaría también a `/api/*`.
- `ResponseHeadersPolicy`:
  - HSTS de 2 años con `includeSubdomains` y `preload`.
  - CSP `default-src 'self'; img-src 'self' data:; connect-src 'self' ${PAYMENT_PROVIDER_ORIGIN}; frame-ancestors 'none'; object-src 'none'; base-uri 'self'`.
  - `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
  - Un `Permissions-Policy` personalizado.

- [ ] **Paso 1: tests que fallan.**
  - El template tiene `AWS::RDS::DBInstance` con `PubliclyAccessible: false`.
  - `AWS::CloudFront::ResponseHeadersPolicy` tiene `StrictTransportSecurity.Override: true`.
  - El ingress del SG del ALB solo usa `SourcePrefixListId`.
  - `JSON.stringify(template)` no contiene ningún término de `loadTerms` (importado de la tarea 2).
- [ ] **Paso 2:** `pnpm --filter infra test` → FAIL. **Paso 3:** implementar. **Paso 4:** → PASS.
- [ ] **Paso 5:** `pnpm --filter infra exec cdk deploy` (lo corre el usuario o el agente con sus credenciales) → `curl -s https://<DistributionDomainName>/api/health` responde `{"status":"ok"}`.
- [ ] **Paso 6:** `pnpm --filter ./infra run secret:provider` y `pnpm --filter ./infra run deploy:web` → `curl -sI https://<dominio>/` devuelve `200`, con `strict-transport-security` y `content-security-policy` presentes.
- [ ] **Paso 7:** commit `feat(infra): add cdk stack with cloudfront, alb, fargate and rds`.

### Tarea 7: Persistencia: Prisma, migraciones, seed y adaptadores

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S1

**Archivos:**

- Crear: `apps/api/prisma/schema.prisma` (modelos de §5.3 del spec, más `Transaction.requestHash String`, `@@index([status, createdAt])`, `CHECK (stock >= 0)` en la migración SQL), `apps/api/prisma/migrations/*`, seed (hecho en S1: 20 productos con `upsert` por `id` fijo que solo crea, en `src/product/infrastructure/seed*.ts`, `imageUrl` en `/images/products/*.webp`). En S3: `Transaction.installments Int`, sin `Delivery.postalCode`
- Crear: `apps/api/src/shared/infrastructure/persistence/prisma.service.ts` (hecho), `apps/api/src/product/infrastructure/prisma-product.repository.ts` (hecho), y en S3 `apps/api/src/transaction/infrastructure/{prisma-transaction.repository,prisma-stock.repository,prisma-unit-of-work,transaction.mapper}.ts`, `apps/api/src/customer/infrastructure/prisma-customer.repository.ts`, `apps/api/src/delivery/infrastructure/prisma-delivery.repository.ts`
- Prueba: `*.spec.ts` junto a cada adaptador (unitarias con `jest-mock-extended` sobre `PrismaClient`), `apps/api/test/integration/stock.int-spec.ts` y `transaction-status.int-spec.ts` (Postgres real con `DATABASE_URL`; script `test:int`, que corre en el CI con el servicio de la tarea 4)

**Interfaces:**

- Consume: los puertos de la tarea 6.
- Produce: implementaciones de esos puertos. `PrismaStockRepository.reserve` usa `$executeRaw\`UPDATE "Product" SET stock = stock - ${qty}, "updatedAt" = now() WHERE id = ${id} AND stock >= ${qty}\``, y `=== 1`es éxito.`PrismaUnitOfWork.run`usa`prisma.$transaction(async tx => …)`y, si`work`devuelve`err`, lanza un `RollbackSignal`interno que atrapa y convierte de nuevo en ese`err`. Esta es la única excepción permitida y vive en `infrastructure`.

- [ ] **Paso 1: tests que fallan.**
  - (Unit) `reserve` devuelve false cuando `$executeRaw` resuelve 0.
  - Los mappers convierten ida y vuelta un `Transaction` sin perder campos.
  - `run` devuelve el `err` y no hace commit (verificado porque `$transaction` rechazó).
  - (Integración) stock 1, dos `reserve(id, 1)` concurrentes con `Promise.all` → `[true, false]` en cualquier orden y stock final 0.
  - (Integración) el seed corrido dos veces deja 20 productos (hecho en S1).
  - (Integración) `resolveIfPending(id, 'DECLINED')` dos veces concurrentes con `Promise.all` → `[true, false]` en cualquier orden.
- [ ] **Paso 2:** `pnpm --filter api exec prisma migrate dev --name <cambio>` (con `docker compose up -d`); `pnpm --filter api test` → FAIL.
- [ ] **Paso 3:** implementar. **Paso 4:** `pnpm --filter api test:cov` y `pnpm --filter api test:int` → PASS.
- [x] **Paso 5:** migrate y seed al arrancar el contenedor (hecho en #77: `ENTRYPOINT ["/entrypoint.sh"]`).
- [ ] **Paso 6:** commit `feat(api): add prisma schema, seed and repository adapters`.

### Tarea 8: Adaptador del proveedor de pagos

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S2

**Archivos:**

- Crear: `apps/api/src/payment/infrastructure/{http-payment-gateway,integrity-signature,provider-status.mapper}.ts` y `apps/api/src/payment/payment.module.ts` (exporta `PAYMENT_GATEWAY`, nunca el adaptador)
- Prueba: `*.spec.ts` (con `global.fetch` mockeado)

**Interfaces:**

- Consume: `AppConfig.paymentProvider` (tarea 5) y el puerto `PaymentGateway` (`payment/domain/payment-gateway.ts`, tarea 6).
- **Contrato confirmado en el sandbox el 2026-12-17** (#116). Lo que sigue manda sobre lo supuesto antes:
  - Aceptación: `GET /merchants/{publicKey}` → `data.presigned_acceptance` y `data.presigned_personal_data_auth`, cada uno con `acceptance_token` y `permalink` `https`.
  - Tokenización desde el navegador: `POST {VITE_PAYMENT_PROVIDER_URL}/tokens/cards` con la llave pública; CORS abierto (`Allow-Origin: *`, permite `Authorization` y `Content-Type`). Responde 201 `{ status: 'CREATED', data: { id, brand, last_four, bin, exp_month, exp_year, card_holder, validity_ends_at } }`; el token vale unos 2 días.
  - Pago: `POST /transactions` responde 201 con `data.status: 'PENDING'` y `data.payment_method.installments`; a los pocos segundos `GET /transactions/{id}` da `APPROVED` o `DECLINED` (con `status_message`). La firma `sha256(reference + amountInCents + currency + integritySecret)` es la correcta.
  - Cuotas 1, 3, 6 y 12 aceptadas. `installments_config.available_installments` y `accepted_payment_methods` del comercio no limitan el pago con tarjeta: no se usan.
  - **Monto mínimo: 150000 centavos ($ 1.500 COP).** Por debajo, 422 en `valid_amount_in_cents`.
  - `GET /transactions?reference={ref}` exige la **llave privada** (con la pública da 401) y responde `{ data: [tx], meta: {} }`; si no existe, `{ data: [] }` con 200.
  - Tarjetas de prueba: aprobación `4242 4242 4242 4242`; rechazo `4111 1111 1111 1111`.
  - Los montos de prueba del sandbox son de 500000 centavos o más.
- Produce: `integritySignature(reference: string, amountInCents: number, currency: 'COP', secret: string): string`, el hex de `sha256(reference + amountInCents + currency + secret)`.
- Produce: `HttpPaymentGateway implements PaymentGateway`.
  - `getAcceptance`: `GET {apiUrl}/merchants/{publicKey}` → `data.presigned_acceptance.{acceptance_token, permalink}` y `data.presigned_personal_data_auth.{acceptance_token, permalink}`.
  - `createCardPayment`: `POST {apiUrl}/transactions` con `Authorization: Bearer {privateKey}` y el cuerpo `{ amount_in_cents, currency, signature, customer_email, reference, acceptance_token, accept_personal_auth, payment_method: { type: 'CARD', token, installments } }`.
  - `getPayment`: `GET {apiUrl}/transactions/{id}`.
  - `findPaymentByReference`: `GET {apiUrl}/transactions?reference={ref}` con la llave privada; el primer resultado o `null`.
  - Clasificación de fallos por operación (spec §5.4), con `details.providerError` tomado del cuerpo pero **sin tokens ni llaves**. Cualquier otro status (3xx) o cuerpo que no sea JSON se trata como `PAYMENT_PROVIDER_UNAVAILABLE`.

    | Operación                                               | Respuesta del proveedor                                             | Error del puerto                                                                                                        |
    | ------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
    | `createCardPayment`                                     | 422 u otro 4xx que no sea 401, 403, 404 ni 429                      | `PAYMENT_REJECTED`                                                                                                      |
    | `createCardPayment`                                     | 401, 403 o 404 (llave o URL mal configurada)                        | `PAYMENT_PROVIDER_UNAVAILABLE` con `details.reason: 'PROVIDER_CONFIG'`, log de nivel error y sin la llave en el mensaje |
    | `createCardPayment`                                     | 429, 5xx, timeout (`AbortSignal.timeout(timeoutMs)`) o error de red | `PAYMENT_PROVIDER_UNAVAILABLE` (sin `reason`)                                                                           |
    | `getAcceptance`, `getPayment`, `findPaymentByReference` | cualquier fallo, incluidos 401, 403 y 404                           | `PAYMENT_PROVIDER_UNAVAILABLE`; los 401, 403 y 404 además con `details.reason: 'PROVIDER_CONFIG'` y log de error        |

    `details.reason: 'PROVIDER_CONFIG'` no agrega un `code` nuevo al catálogo de `docs/api/conventions.md`: solo permite a `CreateTransaction` distinguir la configuración de un fallo transitorio.

  - `createCardPayment` nunca reintenta con la misma `reference`.

- [ ] **Paso 1: tests que fallan.**
  - `integritySignature('ref-1', 11300000, 'COP', 'secret')` es igual a `createHash('sha256').update('ref-111300000COPsecret').digest('hex')`.
  - Un 201 con `data.status 'PENDING'` → `ok({ providerTransactionId, status: 'PENDING' })`.
  - Un 422 → `err` `PAYMENT_REJECTED`; un 503 → `PAYMENT_PROVIDER_UNAVAILABLE`; un `fetch` que rechaza con `TimeoutError` → `PAYMENT_PROVIDER_UNAVAILABLE`.
  - Un 401 en `createCardPayment` → `PAYMENT_PROVIDER_UNAVAILABLE` con `details.reason === 'PROVIDER_CONFIG'` (no `PAYMENT_REJECTED`) y el mensaje del error no contiene la llave; un 503 → `PAYMENT_PROVIDER_UNAVAILABLE` **sin** `reason`.
  - Un 429 → `PAYMENT_PROVIDER_UNAVAILABLE` sin `reason`; un 404 en `createCardPayment` → con `reason: 'PROVIDER_CONFIG'`; un 3xx o un cuerpo que no es JSON → `PAYMENT_PROVIDER_UNAVAILABLE`.
  - Un 401 en `getPayment` y en `findPaymentByReference` → `PAYMENT_PROVIDER_UNAVAILABLE` con `reason: 'PROVIDER_CONFIG'`.
  - Un 5xx o un timeout en `createCardPayment` llama a `fetch` una sola vez: no reintenta con la misma `reference`.
  - Un 422 con `messages.reference: ['La referencia ya ha sido usada']` → `PAYMENT_REJECTED`.
  - `findPaymentByReference` con `{ data: [] }` → `ok(null)`; con `{ data: [tx] }` → `ok` con el primer elemento.
  - Los headers enviados no contienen la llave privada en `getAcceptance`.
  - Ningún error devuelto incluye `cardToken` en `details`.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(api): add payment provider http adapter with integrity signature`.

### Tarea 9: Casos de uso de lectura

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S1

**Archivos:**

- Hecho en S1: `apps/api/src/product/application/{list-products,get-product,get-product-stock}.use-case.ts` y `apps/api/test/fakes/in-memory-product.repository.ts`.
- Crear: `apps/api/src/checkout/application/get-checkout-config.use-case.ts` (S2), `apps/api/src/customer/application/get-customer.use-case.ts` y `apps/api/src/delivery/application/get-delivery.use-case.ts` (S4)
- Crear: `apps/api/test/fakes/in-memory-*.ts` (fakes de los puertos nuevos, reutilizados en las tareas 10 y 11)
- Prueba: `*.use-case.spec.ts`

**Interfaces (producidas):**

- `ListProducts.execute({ page, limit }): Promise<Result<{ items: Product[]; total: number }, never>>` (hecho en S1)
- `GetProduct.execute(id)` → `PRODUCT_NOT_FOUND`
- `GetProductStock.execute(id): Result<{ productId, available }>`
- `GetCheckoutConfig.execute(): Result<{ baseFeeInCents, deliveryFeeInCents, currency: 'COP', acceptance: Acceptance }>` (propaga el error del gateway)
- `GetCustomer.execute(id): Result<{ id, fullName, email /* enmascarado */, phoneLast4 }>`
- `GetDelivery.execute(id)`

- [ ] **Paso 1: tests que fallan.**
  - Un producto inexistente → `err.code === 'PRODUCT_NOT_FOUND'`.
  - `GetCustomer` sobre `ana@mail.com` → email `a**@mail.com`.
  - `GetCheckoutConfig` con el gateway en `err(PAYMENT_PROVIDER_UNAVAILABLE)` → mismo `err`.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar (las clases reciben sus puertos por constructor; sin decoradores de Nest). **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(api): add read use cases for products, stock, checkout config, customers and deliveries`.

### Tarea 10: Caso de uso CreateTransaction (pipeline ROP)

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S3

**Archivos:**

- Crear: `apps/api/src/transaction/application/{create-transaction.use-case,apply-final-status,create-transaction.input,transaction.view,request-hash}.ts` y `apps/api/src/transaction/transaction.module.ts` (importa `ProductModule`, `CustomerModule`, `DeliveryModule` y `PaymentModule` y pide sus puertos)
- Prueba: `create-transaction.use-case.spec.ts`

**Interfaces:**

- Consume: los puertos (tarea 6), los fakes (tarea 9) y `AppConfig` (solo las tarifas, inyectadas como números).
- Produce:

```ts
CreateTransactionInput { idempotencyKey: string; productId: string; quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { addressLine: string; city: string; region: string };
  payment: { cardToken: string; cardBrand: CardBrand; cardLast4: string; installments: number;
             acceptanceToken: string; personalDataAuthToken: string } }
TransactionView { id, reference, status, productId, quantity, installments, amounts, cardBrand, cardLast4, customerId, deliveryId, createdAt: string }
CreateTransaction.execute(input): Promise<Result<{ transaction: TransactionView; replayed: boolean }, DomainError>>
requestHash(input): string   // sha256 del JSON canónico de input sin idempotencyKey ni cardToken
applyFinalStatus(uow: UnitOfWork, txId: string, status: FinalStatus, now: Date): Promise<Result<TransactionView, DomainError>>
  // idempotente y atómica: dentro de uow.run llama a transactions.resolveIfPending(txId, status, now);
  // si devuelve false (otro proceso ya la resolvió), devuelve la vista actual sin tocar stock ni entrega.
  // si devuelve true: APPROVED → delivery.assign(); otro → delivery.cancel() + stock.release(productId, quantity)
```

- Referencia: `CC-${idGenerator.uuid()}`.
- Pipeline:
  1. Buscar por idempotencyKey. Si existe con el mismo hash, `ok({replayed: true})`; si existe con otro hash, `IDEMPOTENCY_CONFLICT`.
  2. `UnitOfWork.run`: producto (`PRODUCT_NOT_FOUND`) → `stock.reserve` (si es false, `OUT_OF_STOCK` con `available`) → `customers.upsertByEmail` → guardar `Transaction PENDING` y `Delivery PENDING`.
  3. `gateway.createCardPayment`:
     - `ok` → `attachProviderId` y guardar (y, si el status ya es final, aplicar `applyFinalStatus`).
     - `PAYMENT_REJECTED` → resolver `ERROR`, cancelar la entrega, `stock.release`, devolver `err(PAYMENT_REJECTED)` con `details.transactionId`.
     - `PAYMENT_PROVIDER_UNAVAILABLE` con `details.reason === 'PROVIDER_CONFIG'` → el proveedor nunca creó el pago: resolver `ERROR`, cancelar la entrega, `stock.release` y devolver `err(PAYMENT_PROVIDER_UNAVAILABLE)` (502) con `details.transactionId`.
     - `PAYMENT_PROVIDER_UNAVAILABLE` sin esa marca → **dejar PENDING sin liberar** y devolver `err(PAYMENT_PROVIDER_UNAVAILABLE)` con `details.transactionId`.

- [ ] **Paso 1: tests que fallan.**
  - `applyFinalStatus` llamado dos veces con `DECLINED` restaura el stock una sola vez.
  - Dos `applyFinalStatus(DECLINED)` **concurrentes** (`Promise.all`, el fake de `resolveIfPending` es atómico) restauran el stock una sola vez y cancelan la entrega una sola vez.
  - `installments` llega a la vista y al `CardPaymentInput`.
  - Camino feliz: precio 5000000 × 2 → `amounts.totalInCents === 11300000`; status `PENDING`; el stock del fake baja en 2; `replayed: false`.
  - La misma key con el mismo input → `replayed: true`, el gateway se llama una sola vez y el stock baja una sola vez.
  - La misma key con `quantity` distinto → `IDEMPOTENCY_CONFLICT`.
  - Stock 1 y quantity 2 → `OUT_OF_STOCK` con `details.available === 1`; no se crea ninguna transacción.
  - Un total menor que 150000 centavos (mínimo del sandbox) → `VALIDATION` antes de reservar stock ni llamar al proveedor. El seed no tiene precios tan bajos (el menor es $ 29.900), así que es una guarda del caso borde.
  - Gateway `PAYMENT_REJECTED` → transacción `ERROR`, entrega `CANCELLED`, stock restaurado.
  - Gateway `PAYMENT_PROVIDER_UNAVAILABLE` con `details.reason: 'PROVIDER_CONFIG'` → transacción `ERROR`, entrega `CANCELLED`, stock restaurado y `err.details.transactionId` definido.
  - Gateway `PAYMENT_PROVIDER_UNAVAILABLE` sin `reason` → transacción `PENDING`, stock **no** restaurado y `err.details.transactionId` definido.
  - El cliente existente (mismo email) se reutiliza.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar con `andThenAsync` encadenado (sin `if` anidados de más de un nivel). **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(api): add create transaction use case with stock reservation and idempotency`.

### Tarea 11: Estado de la transacción y reconciliador programado

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S4

**Archivos:**

- Crear: `apps/api/src/transaction/application/{get-transaction-status,reconcile-pending-transactions}.use-case.ts`
- Crear: `apps/api/src/transaction/interfaces/reconciliation.job.ts` (`@nestjs/schedule` 6.1.3, `@Cron('*/5 * * * *')`; `ScheduleModule.forRoot()` en `AppModule`)
- Prueba: `*.spec.ts`

**Interfaces (producidas):**

- Consume: `applyFinalStatus` (tarea 10).
- `GetTransactionStatus.execute(id)`: `TRANSACTION_NOT_FOUND`. Si está `PENDING` y tiene `providerTransactionId`, hace `getPayment`; si el estado es final, aplica `applyFinalStatus`. Si el gateway falla, devuelve la vista `PENDING` (no es un error para el cliente), **incluso con `reason: 'PROVIDER_CONFIG'`**: el pago ya existe en el proveedor, así que nunca se libera stock por un fallo de consulta; el adaptador ya dejó el log de error.
- `ReconcilePendingTransactions.execute(now): Promise<Result<{ checked: number; resolved: number }, never>>`:
  - Toma las transacciones con `findPendingOlderThan(now - 5 min)`.
  - Con `providerTransactionId` → `getPayment`.
  - Sin él y con más de 15 min → `findPaymentByReference`. Si es `null`, resuelve `ERROR` (libera el stock); si existe, guarda el id y aplica el estado.

- [ ] **Paso 1: tests que fallan.**
  - `PENDING` + gateway `APPROVED` → la vista es `APPROVED`, la entrega `ASSIGNED` y el stock sin cambios.
  - `PENDING` + gateway `DECLINED` → el stock se restaura una sola vez aunque `GetTransactionStatus` se llame dos veces.
  - Gateway `UNAVAILABLE` → `ok` con `PENDING`, también con `details.reason: 'PROVIDER_CONFIG'` (stock sin cambios).
  - Reconciliador: una de 3 min sin tocar; una de 6 min con id y `APPROVED` → resuelta; una de 20 min sin id con referencia inexistente → `ERROR` y stock liberado; resultado `{ checked: 2, resolved: 2 }`.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(api): add transaction status sync and scheduled reconciliation`.

### Tarea 12: Capa HTTP: controladores, DTOs, sobre de respuesta, seguridad y Swagger

> Actualizado: el formato de respuesta es el sobre de `docs/api/conventions.md`, no Problem Details. En S1 esta tarea se partió en #79 (base HTTP) y #80 (productos); con #108 la base vive en `shared/interfaces/http/` y cada controlador en la `interfaces/` de su funcionalidad. Lo pendiente: `checkout` (S2), `transactions` (S3) y `transactions/:id`, `customers`, `deliveries` (S4).

**Agente:** api-builder · **Etiquetas:** area:api, type:feat · **Slice:** S1

**Archivos:**

- Hecho: `apps/api/src/product/interfaces/products.controller.ts` y la base en `apps/api/src/shared/interfaces/http/` (sobre, errores, `result-to-http.ts`, Swagger, validación).
- Crear: `apps/api/src/<funcionalidad>/interfaces/<recurso>.controller.ts` y `interfaces/dto/*.ts` para `checkout`, `transaction`, `customer` y `delivery` (requests con `class-validator`; responses con `@ApiProperty` y ejemplos en `shared/interfaces/http/swagger/swagger-examples.ts`)
- Modificar: `<funcionalidad>.module.ts` de cada una (casos de uso con `useFactory`, puertos con tokens `Symbol`) y `app.module.ts` (solo importa los módulos)
- Hecho en #79 (`shared/interfaces/http/configure-http-app.ts`): (`helmet()`, `enableCors({ origin: config.corsOrigin })`, `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` con un `exceptionFactory` que produce el sobre 400 `VALIDATION` con `data.errors[]` (`docs/api/conventions.md`), `ThrottlerGuard` global con 60 req/min y `@Throttle({ default: { limit: 10, ttl: 60000 } })` en `POST /transactions`, y `setupSwagger(app)`)
- Prueba: `apps/api/src/<funcionalidad>/interfaces/*.controller.spec.ts` (supertest con `test/http/create-test-app.ts` y use cases sobre fakes)

**Interfaces:**

- Consume: todos los use cases (tareas 9–11).
- Produce: los endpoints de §5.5 del spec. `POST /api/transactions` responde 201 (nueva) o 200 (`replayed`); exige el header `Idempotency-Key` UUID v4 (si falta o es inválido, 400 con `code: 'VALIDATION'`).
- Produce: `toHttpError(error: DomainError): HttpError`, que responde con el sobre de `docs/api/conventions.md` (~~`toProblem` / Problem Details~~, reemplazado). Mapa de códigos:

| code                                                                             | status                             |
| -------------------------------------------------------------------------------- | ---------------------------------- |
| VALIDATION                                                                       | 400                                |
| PRODUCT_NOT_FOUND, TRANSACTION_NOT_FOUND, CUSTOMER_NOT_FOUND, DELIVERY_NOT_FOUND | 404                                |
| OUT_OF_STOCK, IDEMPOTENCY_CONFLICT, INVALID_TRANSITION                           | 409                                |
| PAYMENT_REJECTED                                                                 | 422                                |
| PAYMENT_PROVIDER_UNAVAILABLE                                                     | 502                                |
| errores no controlados                                                           | 500 (`detail` genérico, sin stack) |
| throttler                                                                        | 429 (con `Retry-After`)            |

`details.transactionId`, si existe, se expone en `data.transactionId` del sobre.

- Request DTO: `quantity` es un entero entre 1 y 5; `email` usa `IsEmail`; `phone` se normaliza quitando espacios y cumple `^3\d{9}$` (celular colombiano, spec §6.7); `cardLast4` cumple `^\d{4}$`; `cardBrand` es `IsIn(['VISA','MASTERCARD'])`; `installments` es un entero entre 1 y 36; los textos tienen trim, `MinLength(2)` y `MaxLength(120)` (`cardHolder`, si se envía, `MaxLength(60)`), igual que las reglas del front (spec §6.7).
- Swagger: cada operación declara **todas** sus respuestas con `examples` con nombre según §5.6 del spec (los objetos de ejemplo viven en `swagger-examples.ts`); headers `Idempotency-Key`, `Retry-After` y `X-RateLimit-*`; tags; `operationId` = `<Tag>_<accion>`; la descripción general con el flujo y el diagrama de estados.

- [ ] **Paso 1: tests que fallan (uno por fila de la tabla y por caso borde).**
  - `GET /api/products` → 200, página con `stock` y `meta.pagination` (hecho en S1).
  - `GET /api/products/<uuid inexistente>` → 404, `content-type: application/json` y `code: 'PRODUCT_NOT_FOUND'` en el primer nivel del sobre.
  - `GET /api/products/not-a-uuid` → 400.
  - `POST /api/transactions` sin `Idempotency-Key` → 400.
  - Con un campo extra `cardNumber` → 400, y `errors[0].field === 'cardNumber'`. Esto prueba que el número de tarjeta se rechaza.
  - Un 409 por stock → `code: 'OUT_OF_STOCK'`.
  - Un 502 trae `transactionId`.
  - Una repetición idempotente → 200.
  - 11 POST en 60 s → el último es 429.
  - `GET /api/customers/:id` devuelve el email enmascarado.
  - La respuesta incluye `x-content-type-options: nosniff` (Helmet).
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** `pnpm --filter api test:cov` → PASS, ≥ 85.
- [ ] **Paso 5:** prueba manual: `docker compose up -d && pnpm --filter api start:dev`, y luego abrir `http://localhost:3000/api/docs`. Se ven las 7 tags y `POST /transactions` muestra los ejemplos 201, 200, 400, 404, 409, 422, 429, 502 y 500.
- [ ] **Paso 6:** commit `feat(api): expose rest endpoints with the response envelope, security middleware and swagger`.

### Tarea 13: OpenAPI versionado y prueba de completitud

**Agente:** api-builder · **Etiquetas:** area:api, type:test · **Slice:** S5

**Archivos:**

- Crear: `apps/api/scripts/export-openapi.ts` (levanta la app con los puertos simulados, sin BD, y escribe `docs/api/openapi.json` ordenado y con indentación de 2 espacios), y el script `openapi:export` y `openapi:check` (`export` + `git diff --exit-code docs/api/openapi.json`)
- Crear: `docs/api/openapi.json`
- Prueba: `apps/api/src/shared/interfaces/http/swagger/openapi-completeness.spec.ts`
- Modificar: `.github/workflows/ci.yml` (paso `pnpm --filter api openapi:check`)

- [ ] **Paso 1: test que falla.** Para cada `path` y método del documento generado:
  - Hay al menos un código 2xx y un 4xx.
  - Cada respuesta tiene `content[*].examples` o `example`.
  - Toda respuesta (2xx, 4xx y 5xx) referencia el esquema del sobre de `docs/api/conventions.md`.
  - `POST /api/transactions` declara el parámetro de header `Idempotency-Key` con `required: true`.
- [ ] **Paso 2:** FAIL hasta que la tarea 12 esté completa; si algo falta, corregirlo en los DTO o decoradores. **Paso 3:** PASS.
- [ ] **Paso 4:** `pnpm --filter api openapi:export && pnpm --filter api openapi:check` → código 0.
- [ ] **Paso 5:** commit `test(api): version openapi document and enforce response documentation`.

### Tarea 16: Átomos

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S1 (requiere la aprobación de los tokens, tarea 14, paso 6)

**Archivos:** `apps/web/src/shared/ui/atoms/<Name>/{<Name>.tsx, <Name>.stories.tsx, <Name>.spec.tsx, index.ts}` para `Button`, `Input`, `Label`, `Icon`, `CardBrandLogo`, `Spinner`, `Price`, `Badge` y `Text`.

**Interfaces (producidas):**

- `Button({ variant: 'primary'|'secondary'|'ghost', size?: 'md'|'lg', loading?: boolean, fullWidth?: boolean, ...ButtonHTMLAttributes })`. Con `loading` queda `disabled` y `aria-busy`.
- `Input` (`forwardRef`, `invalid?: boolean` → `aria-invalid`).
- `Label`.
- `Icon({ name: 'close'|'check'|'error'|'clock'|'truck' })` como SVG inline.
- `CardBrandLogo({ brand: 'VISA'|'MASTERCARD'|'UNKNOWN' })` como SVG inline con `aria-label`.
- `Spinner({ label })`.
- `Price({ cents })`, que usa `formatCOP`.
- `Badge({ tone: 'success'|'danger'|'warning'|'neutral' })`.
- `Text({ as, size, weight })` con `overflow-wrap: anywhere`.

- [ ] **Paso 1: tests que fallan, usando `composeStories`.**
  - La story `Loading` de Button está deshabilitada y tiene `aria-busy="true"`.
  - `Price` con 11300000 muestra `113.000`.
  - `CardBrandLogo` VISA tiene el role `img` y el nombre `VISA`.
  - `Input` con `invalid` tiene `aria-invalid="true"`.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar solo con tokens de Tailwind (sin stylelint: las reglas de estilo son de ESLint). **Paso 4:** `pnpm --filter web exec jest src/shared/ui/atoms` → PASS.

> En S1 (#82) se hicieron `Button`, `Text`, `Price`, `Badge` y `Spinner`. `Input`, `Label`, `Icon` y `CardBrandLogo` van en S2.

- [ ] **Paso 5:** commit `feat(web): add atomic components with stories`.

### Tarea 17: Moléculas

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S2

**Archivos:** misma estructura en `apps/web/src/shared/ui/molecules/` para `FormField`, `CardNumberField`, `ExpiryCvcRow`, `QuantitySelector`, `SummaryRow` y `StockIndicator` (`QuantitySelector` y `StockIndicator` hechos en S1, #83). `CardNumberField` y `ExpiryCvcRow` se conectan a react-hook-form desde el organismo (`Controller` o `register`), no lo importan.

**Interfaces (producidas):**

- `FormField({ label, error?, children })`: enlaza `id`, `aria-describedby` y el error con `role="alert"`.
- `CardNumberField({ value, onChange(digits: string), error? })`: muestra `formatCardNumber` y el `CardBrandLogo` detectado.
- `ExpiryCvcRow({ month, year, cvc, onChange, errors })`.
- `QuantitySelector({ value, max, onChange })`: entre 1 y `min(max, 5)`; los botones `−` y `+` tienen `aria-label`.
- `SummaryRow({ label, cents, emphasis? })`.
- `StockIndicator({ stock })`: con 0 muestra "Agotado"; con 3 o menos, "Últimas N unidades"; si no, "N disponibles".

- [ ] **Paso 1: tests que fallan.**
  - Escribir `5555 5555` en `CardNumberField` llama a `onChange('55555555')` y muestra el logo de Mastercard.
  - `QuantitySelector` con `max=2` deshabilita `+` en 2.
  - `StockIndicator` con `stock=0` muestra "Agotado".
  - `FormField` con error conecta `aria-describedby` con el texto del error.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(web): add molecules for forms, quantity and summary`.

### Tarea 18: Servicios y store de Redux

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S1 (no requiere la aprobación de los tokens)

**Archivos:**

- Hecho en S1 (#81): `apps/web/src/shared/api/{http-client,interceptors,api-error,api-response}.ts`, `apps/web/src/catalog/{api,store}/`, `apps/web/src/app/store/`.
- Crear: `apps/web/src/checkout/api/{checkout-api,payment-provider-client}.ts`, `apps/web/src/checkout/store/checkout.slice.ts`, `apps/web/src/transaction/api/transaction-api.ts`, `apps/web/src/transaction/store/transaction.slice.ts` (con sus thunks y selectors); registrar los slices en `apps/web/src/app/store/store.ts`
- Prueba: `*.spec.ts` por archivo (con `fetch` mockeado y un store real)

**Interfaces (producidas):**

```ts
// services
class ApiError extends Error { status; code; message; traceId; errors }   // sobre de docs/api/conventions.md (reemplaza a ProblemDetails)
getProducts({ page, limit }): Promise<Page<ProductDto>> /* hecho en S1 */; getProduct(id): Promise<ProductDto>; getCheckoutConfig(): Promise<CheckoutConfigDto>
createTransaction(body: CreateTransactionBody, idempotencyKey: string):
  Promise<{ kind: 'created' | 'replayed'; transaction: TransactionDto } | { kind: 'pending-unknown'; transactionId: string }>
  // un 502 con transactionId se convierte en 'pending-unknown'; cualquier otro problema lanza ApiError
getTransaction(id): Promise<TransactionDto>
tokenizeCard(card: { number; cvc; expMonth; expYear; cardHolder }): Promise<{ token: string }>
  // POST `${import.meta.env.VITE_PAYMENT_PROVIDER_URL}/tokens/cards` con Bearer VITE_PAYMENT_PROVIDER_PUBLIC_KEY
  // (acceso a import.meta.env aislado en shared/lib/env/, que se mockea en Jest; usa fetch o una instancia de axios aparte, nunca la de nuestra API)

// store
type CheckoutStep = 'PRODUCT' | 'PAYMENT_FORM' | 'SUMMARY' | 'RESULT';
CheckoutState { step; productId: string | null; quantity: number; customer: Customer | null; delivery: Delivery | null;
  cardMeta: { token: string; brand: CardBrand; last4: string; holder: string; installments: number } | null;
  acceptance: { acceptanceToken: string; personalDataAuthToken: string } | null; idempotencyKey: string | null }
actions: startCheckout({ productId, quantity }), saveCheckoutForm({ customer, delivery, cardMeta, acceptance }),
  goToStep(step), resetCheckout()
thunks: fetchProducts(), fetchCheckoutConfig(), tokenizeAndSave(formValues) /* llama a tokenizeCard; solo guarda cardMeta */,
  submitPayment() /* crea idempotencyKey si es null, la conserva ante reintentos */, pollTransaction(id) /* cada 2 s hasta un estado final o 60 s */
TransactionState { id: string | null; status: TransactionStatus | 'IDLE'; error: SerializedApiError | null; pollingTimedOut: boolean }
selectors: selectSelectedProduct, selectSummary /* { productInCents, baseFeeInCents, deliveryFeeInCents, totalInCents } */, selectCanPay
```

- [ ] **Paso 1: tests que fallan.**
  - `submitPayment` llamado dos veces (reintento tras un error de red) envía la **misma** `Idempotency-Key`.
  - Una respuesta 502 con `transactionId` → `transaction.status === 'PENDING'` y el `id` guardado.
  - `tokenizeAndSave` → el state **no** contiene el número de tarjeta: `JSON.stringify(store.getState())` no incluye `'4242424242424242'` ni el CVC `'123'`.
  - `pollTransaction` con temporizadores falsos: `PENDING` dos veces y luego `APPROVED` → status `APPROVED`; siempre `PENDING` durante 60 s → `pollingTimedOut: true`.
  - `selectSummary` con precio 5000000 × 2 y config → total 11300000.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(web): add api services and redux store for checkout flow`.

### Tarea 19: Persistencia segura y rehidratación

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S2

**Archivos:**

- Crear: `apps/web/src/app/persistence.ts`
- Modificar: `apps/web/src/app/store/store.ts` (`createListenerMiddleware` y `preloadedState`)
- Prueba: `apps/web/src/app/persistence.spec.ts`

**Interfaces (producidas):**

- `STORAGE_KEY = 'cc:checkout:v1'`.
- `selectPersistable(state): PersistedState`, una **lista blanca explícita**: `checkout.{step, productId, quantity, customer, delivery, cardMeta, acceptance, idempotencyKey}` y `transaction.{id, status}`.
- `loadPersistedState(storage = localStorage): Partial<RootState> | undefined`: ignora JSON inválido o con versión distinta y lo borra.
- `resetCheckout` limpia la clave.

- [ ] **Paso 1: tests que fallan.**
  - Después de `saveCheckoutForm`, `localStorage[STORAGE_KEY]` tiene `cardMeta.last4` y no tiene las claves `number` ni `cvc` en ningún nivel (recorrido recursivo).
  - Un JSON corrupto → `undefined` y la clave se elimina.
  - Rehidratar con `{ step: 'RESULT', transaction: { id, status: 'PENDING' } }` deja el store en ese estado.
  - `resetCheckout` → la clave queda `null`.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(web): persist whitelisted checkout state and rehydrate on load`.

### Tarea 20: Organismos y plantillas

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S1

**Archivos:** organismos por dominio: `apps/web/src/catalog/components/ProductCard` (hecho en S1), `apps/web/src/checkout/components/{CardForm,DeliveryForm,PaymentModal,SummaryBackdrop}`, `apps/web/src/transaction/components/TransactionResult`; plantillas en `apps/web/src/shared/ui/templates/{MobileLayout,CheckoutLayout}` (`MobileLayout` hecho en S1). Esquemas zod en `apps/web/src/checkout/schemas/`. Hook `apps/web/src/shared/lib/use-focus-trap/`.

**Herramientas (spec §6.7):** `react-hook-form` 7.93.0, `@hookform/resolvers` 5.9.2, `zod` 4.6.7. La issue que los usa primero los instala con versión exacta.

**Interfaces (producidas):**

- `ProductCard({ product, onPay(quantity) })`: imagen con `width`, `height`, `loading="lazy"`, `decoding="async"` y `srcSet`; el botón "Pagar con tarjeta de crédito" queda deshabilitado si el stock es 0.
- `CardForm` y `DeliveryForm`: `useForm` con `zodResolver` y `mode: 'onTouched'`, con `onSubmit(values)`. Los esquemas usan las utilidades de la tarea 15 y las reglas del spec §6.7, y muestran estos mensajes exactos (los del artifact de Vistas):
  - "Revisa el número de la tarjeta."
  - "Solo aceptamos VISA y Mastercard"
  - "La tarjeta está vencida."
  - "El CVC tiene 3 o 4 dígitos."
  - "Campo obligatorio" (vacío o con menos caracteres que el mínimo)
  - "Email inválido"
  - "Celular inválido"
  - Los tres últimos no están en el artifact: son textos decididos en spec §6.7.
- Cuotas: `<select>` con 1, 3, 6 y 12; ayuda "Elige 1, 3, 6 o 12 cuotas.".
- Si la tokenización falla: alerta "No pudimos validar tu tarjeta." y el botón pasa a "Reintentar". Mientras tokeniza, campos deshabilitados y botón "Validando tarjeta…".
- `PaymentModal({ open, onClose, onSubmit })`: bottom sheet "Paso 1 de 2", `role="dialog"`, `aria-modal`, foco atrapado con `useFocusTrap` (Tab cíclico, Esc cierra, el foco vuelve al disparador); contiene `CardForm`, `DeliveryForm` y el checkbox de términos con los enlaces de `acceptance` (abren en otra pestaña con `rel="noopener noreferrer"`).
- `SummaryBackdrop({ summary, onPay, paying, onBack })`: capa trasera con el producto y capa frontal deslizable con 4 `SummaryRow` y el botón "Pagar".
- `TransactionResult({ status, reference, pollingTimedOut, onBack })`: APPROVED muestra "Pago aprobado"; DECLINED, VOIDED o ERROR muestran "Pago rechazado"; PENDING con timeout muestra "Pago en verificación"; el botón dice "Volver a la tienda".

- [ ] **Paso 1: tests que fallan.**
  - `CardForm` con `378282246310005` muestra "Solo aceptamos VISA y Mastercard".
  - `CardForm` con `4242424242424241` muestra "Revisa el número de la tarjeta.".
  - `DeliveryForm` con celular `2001234567` muestra "Celular inválido".
  - `useFocusTrap`: Tab desde el último elemento vuelve al primero; al cerrar, el foco vuelve al botón que abrió el modal.
  - Pegar `4242-4242-4242-4242` se acepta.
  - Un vencimiento pasado muestra "La tarjeta está vencida.".
  - Esc en `PaymentModal` llama a `onClose`.
  - `SummaryBackdrop` con `paying` deja el botón deshabilitado (contra el doble clic).
  - `TransactionResult` PENDING con timeout muestra la referencia.
  - Story `LongContent` de `ProductCard` y de `DeliveryForm`: con un viewport de 320 px, `scrollWidth <= clientWidth` del contenedor (aserción en un test con jsdom sobre los estilos; además, revisión manual en Storybook).
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS.
- [ ] **Paso 5:** commit `feat(web): add checkout organisms and layout templates`.

### Tarea 21: Páginas, flujo de 5 pasos y recuperación

**Agente:** web-builder · **Etiquetas:** area:web, type:feat · **Slice:** S1

**Archivos:**

- Crear: `apps/web/src/catalog/screens/ProductScreen/`, `checkout/screens/SummaryScreen/`, `transaction/screens/ResultScreen/` (cada pantalla en su carpeta con `.tsx`, `.spec.tsx` e `index.ts`; sin CSS Modules)
- Modificar: `apps/web/src/app/router.tsx` (guards: `/checkout/summary` exige `cardMeta`; `/checkout/result` exige `transaction.id`; si falta, redirige a `/`), `App.tsx` (al montar, si `step === 'RESULT' && status === 'PENDING'`, despacha `pollTransaction`)
- Hecho en S1 (#85): `ProductScreen` con datos reales, "Ver más productos" y `apps/web/public/images/products/*.webp` (20 imágenes, cada una de menos de 200 KB, a 1x y 2x)
- Prueba: `apps/web/src/app/checkout-flow.spec.tsx`

- [ ] **Paso 1: tests que fallan (store real y servicios mockeados).**
  - Flujo completo:
    1. La lista muestra el stock 5.
    2. "Pagar con tarjeta de crédito" abre el modal.
    3. Completar los datos y continuar → `/checkout/summary` con el total `$ 113.000` para la cantidad 2.
    4. "Pagar" → `/checkout/result` con "Pago aprobado".
    5. "Volver a la tienda" → `/`, `getProducts` se llama otra vez y se muestra el stock 3.
  - Entrar directo a `/checkout/summary` sin `cardMeta` redirige a `/`.
  - Montar con el estado persistido `RESULT` + `PENDING` reanuda el polling (se llama a `getTransaction`).
  - Un 409 `OUT_OF_STOCK` en el pago muestra "No hay stock suficiente" y vuelve al producto.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** `pnpm --filter web test:cov` → PASS, ≥ 85.
- [ ] **Paso 5:** prueba manual. `pnpm --filter web dev` con la API local; hacer un pago sandbox real con la tarjeta de prueba aprobada del proveedor y refrescar en cada paso para confirmar que el progreso se conserva.
- [ ] **Paso 6:** commit `feat(web): wire five-step checkout pages with guards and recovery`.

### Tarea 24: Verificador determinista de la rúbrica

**Agente:** infra-builder · **Etiquetas:** area:repo, type:feat · **Slice:** S5

**Archivos:**

- Crear: `scripts/rubric-check/package.json` (`"type": "module"`, `node --test`), `src/index.mjs`, `src/report.mjs`, `src/checks/*.mjs` (un archivo por fila de la tabla §10 del spec)
- Crear: `.claude/skills/rubric-check/SKILL.md` (corre `pnpm rubric`, lee `rubric-report.json` y por cada FAIL propone la issue o tarea que lo resuelve; nunca edita código), y el script raíz `"rubric": "node scripts/rubric-check/src/index.mjs"`
- Modificar: `.github/workflows/ci.yml` (paso `pnpm rubric --offline`)
- Prueba: `scripts/rubric-check/test/*.test.mjs` con directorios fixture

**Interfaces (producidas):**

- `Check { id: string; title: string; points: number; kind: 'base'|'bonus'; online: boolean; run(ctx): Promise<{ status: 'PASS'|'FAIL'|'MANUAL'; evidence: string }> }`
- `ctx = { root, git(args): string, fetch, deployUrl /* de README "URL de la app" o env DEPLOY_URL */, terms /* loadTerms de la tarea 2 */ }`
- Salida: una tabla en stdout ordenada por `id`, `rubric-report.json` (ignorado por git) y código 1 si algún check `base` da FAIL. Con `--offline`, los checks `online` salen como `MANUAL`.
- Chequeos de ROP: cada `apps/api/src/*/application/*.use-case.ts` contiene `execute(` con un tipo de retorno `Promise<Result<`, y ningún `src/*/domain/` ni `src/*/application/` tiene `throw `.
- Chequeo de imágenes: en `apps/web/src/**/*.tsx`, cada `<img` tiene `width=`, `height=` y `loading=`; en `public/images/**`, todos los archivos son `.webp` y pesan menos de 200 KB.

- [ ] **Paso 1: tests que fallan.**
  - Fixture con `coverage-summary.json` en 79.9 → `coverage` FAIL con la evidencia `apps/web lines 79.9 < 80`.
  - Fixture con un use case que tiene `throw` → `rop` FAIL.
  - Fixture con `<img src>` sin `width` → `images` FAIL.
  - Dos ejecuciones sobre el mismo fixture producen un JSON idéntico (sin timestamps).
  - Un término encontrado → la evidencia no contiene el término.
- [ ] **Paso 2:** FAIL. **Paso 3:** implementar. **Paso 4:** PASS. **Paso 5:** `pnpm rubric --offline` en el repo → tabla impresa (los FAIL esperados en este punto son README y despliegue).
- [ ] **Paso 6:** commit `feat(repo): add deterministic rubric checker and skill`.

---

### Tarea 23: Pipelines de despliegue y Storybook en GitHub Pages

**Agente:** infra-builder · **Etiquetas:** area:infra, type:ci · **Slice:** S5

**Archivos:**

- Crear: `.github/workflows/storybook.yml` (en `push` a `main` con cambios en `apps/web/**`: `build-storybook` → `actions/upload-pages-artifact` → `actions/deploy-pages`)
- Crear: `.github/workflows/deploy.yml` (en `workflow_run` de `ci` sobre `main`; OIDC con `aws-actions/configure-aws-credentials` y el rol `GitHubDeployRole`, creado en el stack de la tarea 22 con una trust policy limitada a `<sub_claim_prefix>:environment:production` (subject inmutable del repo) (el job usa `environment: production`, así que GitHub firma ese `sub`; "solo desde `main`" es una regla del environment); corre `cdk deploy --require-approval never` y luego `deploy-web.cli.ts`; los `VITE_*` y `PAYMENT_PROVIDER_ORIGIN` vienen de `secrets`)
- Modificar: `infra/lib/card-checkout-stack.ts` (proveedor OIDC y el rol)

- [ ] **Paso 1:** `infra` test: el rol tiene la condición `token.actions.githubusercontent.com:sub` igual al `sub_claim_prefix` del repo (subject inmutable, `repo:<owner>@<id>/card-checkout@<id>`) más `:environment:production` → PASS.
- [ ] **Paso 2:** merge a `main` → `gh run list -L 3` muestra `storybook` y `deploy` en verde; la URL de Pages responde 200.
- [ ] **Paso 3:** commit `ci: add storybook pages and oidc deploy pipelines`.

### Tarea 25: README, ADRs y diagramas

**Agente:** infra-builder (redacción) con revisión de `code-reviewer` · **Etiquetas:** area:repo, type:docs · **Slice:** S5

**Archivos:**

> El README ya se genera y se verifica con `readme-sync` (#47–#50): secciones obligatorias, bloques `gen:*` y `pnpm readme:check`. Esta tarea se reduce a ADRs, diagramas finales y la cobertura real.

- Modificar: `README.md`, con estas secciones **exactas** (las verifica `rubric-check`):
  - `## Descripción`
  - `## URLs` (con las líneas `URL de la app:`, `URL de la API:`, `Swagger:` y `Storybook:`)
  - `## Arquitectura` (diagrama Mermaid de CloudFront, S3, ALB, ECS y RDS, y de las capas hexagonales)
  - `## Modelo de datos` (Mermaid `erDiagram`)
  - `## Flujo de pago` (Mermaid `sequenceDiagram` y estados)
  - `## Decisiones` (enlaces a ADRs)
  - `## Seguridad`
  - `## Cómo correr en local`
  - `## Pruebas y cobertura` (una tabla generada por `scripts/coverage-table.mjs` desde los `coverage-summary.json`)
  - `## Uso de IA` (agentes, skills, flujo issue → PR y graphify)
- Crear: `docs/adr/0001-stock-reservation.md`, `0002-cloudfront-in-front-of-alb.md`, `0003-card-tokenization-in-browser.md`, `0004-reconciliation-instead-of-webhook.md`, `0005-result-type-for-rop.md`
- Crear: `scripts/coverage-table.mjs` (reemplaza el bloque entre `<!-- coverage:start -->` y `<!-- coverage:end -->`)

- [ ] **Paso 1:** `pnpm test:cov && pnpm readme:sync && pnpm readme:check` → la tabla del README coincide con los JSON.
- [ ] **Paso 2:** `pnpm rubric` → el ítem `readme` da PASS.
- [ ] **Paso 3:** commit `docs: complete readme with architecture, data model, coverage and adrs`.

### Tarea 26: Verificación final en producción

**Agente:** rubric-auditor (diagnóstico) y el agente dueño de cada hallazgo (corrección) · **Etiquetas:** area:repo, type:test · **Slice:** S5

- [ ] **Paso 1:** `DEPLOY_URL=https://<dominio> pnpm rubric` → todos los ítems base en PASS y "Flujo completo" en MANUAL.
- [ ] **Paso 2:** prueba manual en la URL desplegada.
  - Una compra aprobada y una rechazada, con las tarjetas de prueba del sandbox.
  - Un refresh en cada uno de los 5 pasos.
  - Chrome, Firefox y Safari (o WebKit), con 320 px, 375 px, una tablet y un escritorio.
  - Registrar el resultado en `docs/qa/2026-12-17-manual-check.md`.
- [ ] **Paso 3:** `curl -sI https://<dominio>/` y revisar los headers en el Mozilla Observatory; anotar la nota en el README.
- [ ] **Paso 4:** `node scripts/content-guard/src/cli.mjs --history && node scripts/content-guard/src/cli.mjs --github` → código 0.
- [ ] **Paso 5:** commit `test: record final verification results`.

### Tarea 27 (opcional, solo si sobra tiempo): e2e del camino feliz con Cypress

**Agente:** web-builder · **Etiquetas:** area:web, type:test · **Slice:** S5

**Archivos:** `apps/web/cypress.config.ts`, `apps/web/cypress/e2e/checkout.cy.ts` y el script `e2e` (`baseUrl` = `DEPLOY_URL`).

- [ ] **Paso 1:** la prueba recorre las 5 pantallas en un viewport de 375×667 con la tarjeta aprobada del sandbox y verifica que el stock baje en 1.
- [ ] **Paso 2:** `pnpm --filter web e2e` → PASS. `rubric-check`: si existe `cypress/results/*.json` con 0 fallos, "Flujo completo" pasa a PASS.
- [ ] **Paso 3:** commit `test(web): add cypress happy path against deployed app`.

---

## Orden por slices verticales

Cada slice termina **desplegado** y con su flujo usable de punta a punta. Las tareas marcadas con _(parte)_ se dividen: cada slice implementa solo los endpoints, el estado y los componentes que su pantalla usa.

| Slice                                   | Resultado visible                                                                                                            | Tareas                                                                                                                                                                                                                                                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S0 Fundación y despliegue esqueleto** | Página vacía en QA (Cloudflare + Railway) y en producción (CloudFront + ECS) que llama a `/api/health`; tablero automatizado | 1 → 2 → 3 → 4 → 28 → 5 → 14 → 29 → 22 → 23 _(parte: `deploy.yml` de producción con OIDC; `project-status` pasa a `workflow_run` de `deploy-production`)_                                                                                                                                                         |
| **S1 Catálogo**                         | Pantalla 1: productos con stock reales desde RDS                                                                             | 6 → 7 → 9 _(parte: ListProducts, GetProduct, GetProductStock)_ → 12 _(parte: products, stock, sobre de respuesta, Swagger base)_ → 16 → 17 _(parte: QuantitySelector, StockIndicator)_ → 18 _(parte: catalog slice, getProducts)_ → 20 _(parte: ProductCard, MobileLayout)_ → 21 _(parte: ProductPage)_ → deploy |
| **S2 Datos de pago y entrega**          | Pantalla 2: modal con tarjeta tokenizada, entrega y términos, persistido tras refresh                                        | 8 _(parte: getAcceptance)_ → 9 _(parte: GetCheckoutConfig)_ → 12 _(parte: checkout/config)_ → 15 → 17 _(parte: FormField, CardNumberField, ExpiryCvcRow)_ → 18 _(parte: checkout slice, tokenizeCard)_ → 19 → 20 _(parte: CardForm, DeliveryForm, PaymentModal)_ → deploy                                        |
| **S3 Pago**                             | Pantalla 3: resumen en backdrop y cobro real en el sandbox                                                                   | 8 _(parte: createCardPayment)_ → 10 → 12 _(parte: POST /transactions)_ → 17 _(parte: SummaryRow)_ → 18 _(parte: submitPayment)_ → 20 _(parte: SummaryBackdrop, CheckoutLayout)_ → 21 _(parte: SummaryPage)_ → deploy                                                                                             |
| **S4 Resultado y conciliación**         | Pantallas 4 y 5: resultado, regreso con el stock actualizado y conciliación                                                  | 8 _(parte: getPayment, findPaymentByReference)_ → 11 → 9 _(parte: GetCustomer, GetDelivery)_ → 12 _(parte: transactions/:id, customers, deliveries)_ → 18 _(parte: pollTransaction)_ → 20 _(parte: TransactionResult)_ → 21 _(parte: ResultPage, guards, recuperación)_ → deploy                                 |
| **S5 Calidad y entrega**                | Todo verificado y documentado                                                                                                | 13 → 24 → 23 → 25 → 26 → (27 si hay tiempo)                                                                                                                                                                                                                                                                      |

Cada parte: issue → rama desde `qa` → (preguntar por las herramientas no definidas) → TDD → `code-reviewer` → PR hacia `qa` → CI en verde → merge (desplegado en QA, status QA). Releases `qa` → `main` cuando un slice está validado en QA (desplegado en producción, status Done).
