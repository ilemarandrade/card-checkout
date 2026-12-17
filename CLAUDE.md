# Card Checkout

SPA móvil (React + Redux) y API (NestJS, hexagonal + ROP) que cobran un producto con tarjeta en el sandbox de un proveedor de pagos, desplegadas en AWS con cobertura mínima de 85 %.

- Diseño: [`docs/superpowers/specs/2026-12-15-card-checkout-design.md`](docs/superpowers/specs/2026-12-15-card-checkout-design.md)
- Plan: [`docs/superpowers/plans/2026-12-15-card-checkout.md`](docs/superpowers/plans/2026-12-15-card-checkout.md)
- README automatizado: [`diseño`](docs/superpowers/specs/2026-12-16-readme-automation-design.md) · [`plan`](docs/superpowers/plans/2026-12-16-readme-automation.md)

## Flujo de trabajo

- **Rama base: `qa`.** Cada issue sale de `qa` en una rama `<type>/<n>-<slug>` (`feat/12-create-transaction-use-case`) y se integra con un PR hacia `qa` que lleva `Closes #n` (merge commit, **sin squash**). Después `qa` se libera a `main` con un PR `release: <fecha>`.
- **Sin issue no hay trabajo**: ni código, ni docs, ni configuración.
- Conventional Commits en inglés con scope (`api`, `web`, `infra`, `repo`, `ci`, `docs`), validados por commitlint.
- UI y docs en español; código, identificadores y commits en inglés.
- Una etapa a la vez (S0 → S5). Al iniciar una etapa se crean todas sus issues; se implementan en orden. Antes del PR se pasa por el agente `code-reviewer`.
- Detalle paso a paso: skill `.claude/skills/issue-workflow/`.

## Pilas de PR

Para issues encadenadas, una dependencia sin fusionar no frena el trabajo si es un **padre apilable**: su issue tiene `claude:pr-open` o `claude:stacked` y los checks de su PR están en verde. Basta **un** padre no apilable (en curso, sin PR o con checks en rojo) para que la issue espere.

- **Profundidad máxima 5** (la fija `max_stack_depth` en `claude-ops/nightly.yml`; si difieren, gana el menor). Profundidad de la hija = 1 + la mayor profundidad de sus padres sin fusionar; con todos los padres en `qa`, es 0 y no hay pila. La profundidad de un padre se lee de su PR: "(profundidad N)" en el cuerpo, o 0 si su base es `qa`. Si la hija pasaría de 5, espera como una dependencia sin fusionar (se informa, no se comenta).
- **Rama:** `<type>/<n>-<slug>` desde la rama del padre más profundo (empate: el primero de `## Depende de`). Con varios padres, se hace `git merge` de las ramas de los demás.
- **PR** con base en la rama de ese padre (borrador mientras se trabaja). Su cuerpo lleva `Closes #n` y "Apila sobre #<PR>, #<PR> (profundidad N)".
- **Al terminar,** la hija **pasa a lista para revisión** (no queda en borrador: GitHub no fusiona un Stack con borradores), con `claude:stacked` (no `claude:pr-open`), y se **enlaza en un Stack de GitHub** con la REST (sin `gh stack`, que no existe en el sandbox del worker): si el PR del padre ya tiene `stack.number` (`gh api repos/<o>/<r>/pulls/<padre> --jq .stack.number`), `POST /repos/<o>/<r>/stacks/<n>/add` con `{"pull_requests":[<hija>]}`; si no, `POST /repos/<o>/<r>/stacks` con `{"pull_requests":[<padre>,<hija>]}` (de abajo hacia arriba). Un Stack es una cadena lineal: la hija entra en la cadena del padre más profundo; los demás padres solo se traen con `git merge`. Si el enlace falla, no bloquea: el PR sigue siendo válido y se anota en el resumen.
- **Mantenimiento** de las issues con `claude:stacked`: lo hace el worker nocturno al inicio de cada ejecución (y el owner o una sesión local cuando fusiona un padre), de menor a mayor profundidad, sin rebase ni force-push:
  - padre fusionado → base al padre sin fusionar más profundo, o a `qa` si no queda ninguno (`gh pr edit --base`), y `git merge origin/qa`;
  - padre con commits nuevos → `git merge` de su rama;
  - sin padres pendientes y en verde → quitar `claude:stacked` y poner `claude:pr-open`;
  - padre cerrado sin fusionar o conflicto de merge → `claude:blocked` con un comentario.
- **El owner fusiona el Stack entero** desde GitHub o con `gh stack merge` (atómico, de abajo hacia arriba, con merge commit). Si fusiona a mano, de menor a mayor profundidad.

## Conflictos en archivos generados

Al traer `qa` o la rama de un padre (`git merge`), un conflicto en `README.md` dentro de un bloque `<!-- gen:* -->` no se resuelve a mano: se regenera.

1. Si el único archivo en conflicto es `README.md`: `pnpm readme:resolve`. Si falla (hay conflictos fuera de los bloques), `git merge --abort` y se trata como cualquier conflicto (en el worker, `claude:blocked`).
2. `pnpm test:cov`.
3. `pnpm readme:sync` (en el worker: `node scripts/readme-sync/src/cli.mjs --write --only coverage,endpoints,er`, porque no tiene GraphQL).
4. `pnpm readme:check` → exit 0.
5. `git add README.md && git commit --no-edit` y push.

Cualquier otro archivo en conflicto se resuelve a mano o bloquea la issue.

## Reglas globales

- **Nombre prohibido:** nunca se escribe el nombre de la empresa evaluadora (ni en archivos, ramas, commits, issues ni PRs). Se dice "proveedor de pagos" (`payment provider`, `PAYMENT_PROVIDER_*`). Sus URLs y llaves solo van en env o en Secrets Manager; `.env.example` lleva los nombres con valores vacíos. Los términos protegidos se leen de `GUARD_TERMS` → `.local/guard-terms.txt`; si no hay lista, el chequeo falla cerrado y nunca imprime el término.
- **Herramientas:** cada issue trae la herramienta decidida y su versión. Si una issue necesita algo que no está decidido (librería o patrón que el spec no fija), no se elige: se comentan 2–4 opciones con pros, contras y recomendación, y se pone `claude:blocked`. Versiones estables (nada de mayores con menos de 12 meses), fijadas exactas.
- **Stack decidido:** Node 22, pnpm 10, NestJS 10, Prisma 5, PostgreSQL 16, React 18, Vite 5, Redux Toolkit 2, React Router 6, Tailwind v4, Jest 29, Storybook 8, AWS CDK 2.
- Número de tarjeta y CVC nunca llegan a la API ni a `localStorage`.
- Montos en **centavos COP** (`number` entero).
- **Respuestas HTTP según [`docs/api/conventions.md`](docs/api/conventions.md)** (API y web, aunque la issue no lo diga): sobre `{ status, meta: { traceId, pagination? }, code, message, data }`, camelCase, mensajes en español, fechas ISO 8601 UTC, campos sin valor con `null` y logs JSON con `traceId`.
- Mínimo de viewport: 320 px (referencia iPhone SE, 375×667).

## Mapa del monorepo

```
apps/api      API NestJS (hexagonal + ROP)            → apps/api/CLAUDE.md
apps/web      SPA React + Redux (screaming + atómico) → apps/web/CLAUDE.md
infra/        AWS CDK
scripts/      content-guard, rubric-check
docs/         spec, plan y diseño
.claude/      agentes y skills
.github/      plantillas y workflows
```

## Comandos

```
pnpm lint        # ESLint
pnpm typecheck   # tsc en cada workspace
pnpm test:cov    # Jest con cobertura (umbral 85)
pnpm build
pnpm exec prettier --check .
node scripts/content-guard/src/cli.mjs --staged
pnpm readme:sync   # regenera los bloques gen:* del README (tras test:cov)
pnpm readme:check  # falla si el README está desfasado o le faltan secciones
pnpm readme:resolve # resuelve conflictos de README.md dentro de los bloques gen:*
```

## Definición de terminado

Pruebas, lint y typecheck en verde; cobertura ≥ 85; `content-guard --staged` limpio; README al día (narrativa si la issue cambia algo visible, y `pnpm readme:sync` sin diff); sin regresiones en `rubric-check` (cuando exista).

## graphify

Opcional. Si existe en el entorno, `/graphify` después de cada hito (la salida `graphify-out/` no se versiona). Si no existe, se sigue sin él.

## Trabajo nocturno

Este repo lo atiende el trabajador nocturno de `ilemarandrade/claude-ops`.

- **Rama base: `qa`** (no `main`). Los PR van hacia `qa`.
- Las issues con `[manual]` en el título **nunca se tocan**.
- Los comandos que necesitan Docker, base de datos o AWS se saltan y se anotan en el PR; los corre el CI o el owner.
- Solo se implementan issues con `claude:ready` puesto por el owner.

## Estados del tablero

Todo → In Progress (PR abierto hacia `qa` o apilado sobre otro PR) → QA (merge desplegado en QA; también recupera tarjetas que se quedaron en Todo) → Done (release a `main`; la issue se cierra).
