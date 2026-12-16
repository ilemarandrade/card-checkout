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

Para issues encadenadas, cuando la dependencia directa tiene un PR abierto con verificaciones en verde:

- Profundidad máxima 1: la hija sale de la rama del padre (que va a `qa`), nunca de otra hija.
- Rama hija `<type>/<n>-<slug>` desde la rama del padre; PR **borrador** con base en la rama del padre. Su cuerpo lleva `Closes #n` y "Apila sobre #<PR padre>".
- La hija no pasa a listo ni se fusiona hasta que el padre esté fusionado en `qa`. Entonces: `gh pr edit --base qa`, `git merge origin/qa` y `gh pr ready`.
- Si el padre cambia, se hace `git merge` de su rama en la hija (sin rebase ni force-push). Si el padre se cierra sin fusionar, la hija pasa a `claude:blocked`.

## Reglas globales

- **Nombre prohibido:** nunca se escribe el nombre de la empresa evaluadora (ni en archivos, ramas, commits, issues ni PRs). Se dice "proveedor de pagos" (`payment provider`, `PAYMENT_PROVIDER_*`). Sus URLs y llaves solo van en env o en Secrets Manager; `.env.example` lleva los nombres con valores vacíos. Los términos protegidos se leen de `GUARD_TERMS` → `.local/guard-terms.txt`; si no hay lista, el chequeo falla cerrado y nunca imprime el término.
- **Herramientas:** cada issue trae la herramienta decidida y su versión. Si una issue necesita algo que no está decidido (librería o patrón que el spec no fija), no se elige: se comentan 2–4 opciones con pros, contras y recomendación, y se pone `claude:blocked`. Versiones estables (nada de mayores con menos de 12 meses), fijadas exactas.
- **Stack decidido:** Node 22, pnpm 10, NestJS 10, Prisma 5, PostgreSQL 16, React 18, Vite 5, Redux Toolkit 2, React Router 6, Tailwind v4, Jest 29, Storybook 8, AWS CDK 2.
- Número de tarjeta y CVC nunca llegan a la API ni a `localStorage`.
- Montos en **centavos COP** (`number` entero).
- Errores HTTP siempre como Problem Details (RFC 9457).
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

Todo → In Progress (PR abierto hacia `qa`) → QA (merge en `qa`) → Done (release a `main`; la issue se cierra).
