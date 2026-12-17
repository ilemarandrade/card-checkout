# Tablero con PR apilados — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que las issues con PR apilado pasen solas a "In Progress" al abrir el PR y a "QA" al desplegarse.

**Architecture:** se amplía `scripts/project-status` en tres puntos (qué base de PR mueve a "In Progress", cómo se encuentra el PR fusionado de una issue y qué columnas revisa el despliegue a QA) y el filtro de ramas del workflow. La garantía de "llegó a `qa`" sigue siendo `isAncestor(mergeSha, shaDesplegado)`.

**Tech Stack:** Node 22 ESM sin dependencias, `node --test`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-17-board-stacked-prs-design.md` (issue #109).

## Global Constraints

- Sin dependencias nuevas. Código y commits en inglés con scope (`ci`, `docs`); docs en español.
- Rama `fix/109-board-stacked-prs` desde `qa`; PR hacia `qa` con `Closes #109`; sin squash, sin rebase ni force-push.
- Un PR con base `main` no mueve ninguna issue.
- Ninguna issue sube a "QA" si su merge no es ancestro del sha desplegado.
- `--on-release` sigue moviendo solo "QA" → "Done".

## Review Focus

- PR apilado abierto como borrador: el evento `opened` también llega; debe mover a "In Progress" igual (Task 1, prueba con base `feat/83-catalog-molecules`).
- Issue con un PR cerrado sin fusionar y otro fusionado: se toma el fusionado (Task 2, ya cubierto por la prueba existente con `#9` sin `merged_at`).
- Issue en "Todo" cuyo PR se fusionó en la rama del padre pero ese padre aún no llegó a `qa`: su merge no es ancestro de lo desplegado y no se mueve (Task 3).
- La misma issue repetida en "Todo" y en "In Progress" no existe en el tablero (un item tiene un solo estado); no hace falta deduplicar.
- Más de 100 PR cerrados: `mergedPrFor` solo ve los 100 más recientes (igual que hoy). Queda anotado en el PR como límite conocido; no se pagina.

---

### Task 1: "In Progress" para PR con cualquier base menos `main`

**Files:**

- Modify: `scripts/project-status/src/transitions.mjs`
- Modify: `.github/workflows/project-status.yml`
- Test: `scripts/project-status/test/pure.test.mjs`, `scripts/project-status/test/cli.test.mjs`

**Interfaces:**

- Produces: `statusFor({ type: 'pr_opened', baseRef })` → `'In Progress'` si `baseRef !== 'main'`, `null` si es `'main'`.

- [ ] **Step 1: Cambiar las pruebas**

En `pure.test.mjs`, test `statusFor maps events to board columns`, añadir:

```js
assert.equal(statusFor({ type: 'pr_opened', baseRef: 'feat/83-catalog-molecules' }), 'In Progress');
```

En `cli.test.mjs`, renombrar `'--on-pr-opened moves linked issues only when the base is qa'` a `'--on-pr-opened moves linked issues for any base except main'`, añadir el PR `3: { base: { ref: 'feat/83-catalog-molecules' }, body: 'Closes #7' }`, ejecutarlo y esperar:

```js
assert.deepEqual(log.moved, [
  ['item-n5', 'In Progress'],
  ['item-n7', 'In Progress'],
]);
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: FAIL en las dos pruebas (devuelve `null` para la base del padre).

- [ ] **Step 3: Implementar en `transitions.mjs`**

`pr_opened` → `baseRef === 'main' ? null : 'In Progress'`. Actualizar el comentario si menciona `qa`.

- [ ] **Step 4: Workflow**

En `.github/workflows/project-status.yml`, bajo `pull_request:` cambiar `branches: [qa]` por `branches-ignore: [main]`.

- [ ] **Step 5: Correr las pruebas**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add scripts/project-status/src/transitions.mjs scripts/project-status/test/pure.test.mjs scripts/project-status/test/cli.test.mjs .github/workflows/project-status.yml
git commit -m "fix(ci): mark stacked pull requests as in progress on the board (#109)"
```

### Task 2: Encontrar el PR fusionado de una issue sin filtrar por base

**Files:**

- Modify: `scripts/project-status/src/github.mjs`, `scripts/project-status/src/cli.mjs`
- Test: `scripts/project-status/test/board.test.mjs`, `scripts/project-status/test/cli.test.mjs`

**Interfaces:**

- Produces: `github.mergedPrFor(issue: number): Promise<{ number: number, mergeSha: string } | null>` (reemplaza a `mergedQaPrFor`). Pide `GET /repos/<repo>/pulls?state=closed&per_page=100` (sin `base=`) y devuelve el primero con `merged_at` cuyo cuerpo cierra la issue.

- [ ] **Step 1: Cambiar la prueba**

En `board.test.mjs`, test `github helpers build the right requests`: usar `github.mergedPrFor` en lugar de `mergedQaPrFor` (mismas aserciones) y añadir:

```js
const listCall = calls.find(([, path]) => path.includes('pulls?state=closed'));
assert.equal(listCall[1], '/repos/o/r/pulls?state=closed&per_page=100');
```

En `cli.test.mjs`, el doble `github` expone `mergedPrFor` en lugar de `mergedQaPrFor`.

- [ ] **Step 2: Correr y ver que falla**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: FAIL (`github.mergedPrFor is not a function`).

- [ ] **Step 3: Implementar**

Renombrar a `mergedPrFor` en `github.mjs` y quitar `&base=qa` de la ruta; el comentario dice que la base no importa porque el despliegue comprueba el ancestro. En `cli.mjs`, `itemsWithMerge` llama a `github.mergedPrFor`.

- [ ] **Step 4: Correr las pruebas**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/project-status/src/github.mjs scripts/project-status/src/cli.mjs scripts/project-status/test/board.test.mjs scripts/project-status/test/cli.test.mjs
git commit -m "fix(ci): find an issue's merged pull request whatever its base (#109)"
```

### Task 3: El despliegue a QA recupera tarjetas en "Todo"

**Files:**

- Modify: `scripts/project-status/src/cli.mjs`
- Test: `scripts/project-status/test/cli.test.mjs`

**Interfaces:**

- Consumes: `github.mergedPrFor` (Task 2), `board.listItems(status)`, `selectDeployedIssues(items, { fromStatus, isAncestor })` (sin cambios).
- Produces: `--on-qa-deployed <sha>` mueve a "QA" las issues en "Todo" y en "In Progress" cuyo merge es ancestro de `<sha>`.

- [ ] **Step 1: Prueba que falla**

En `cli.test.mjs`, `setup` acepta `todoItems = []` y `listItems` devuelve `todoItems` para `'Todo'`, `qaItems` para `'QA'` y `progressItems` para el resto. Nueva prueba:

```js
test('--on-qa-deployed also moves deployed Todo issues to QA', async () => {
  const { deps, log } = setup({
    todoItems: [
      { itemId: 't8', issue: 8, status: 'Todo' },
      { itemId: 't9', issue: 9, status: 'Todo' },
    ],
    progressItems: [{ itemId: 'i3', issue: 3, status: 'In Progress' }],
    ancestors: ['sha-8', 'sha-3'],
  });
  assert.equal(await run(['--on-qa-deployed', 'abcdef123456'], deps), 0);
  assert.deepEqual(log.moved, [
    ['t8', 'QA'],
    ['i3', 'QA'],
  ]);
});
```

(`t9` no se mueve: su merge no está en lo desplegado.)

- [ ] **Step 2: Correr y ver que falla**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: FAIL (`log.moved` solo trae `i3`).

- [ ] **Step 3: Implementar en `cli.mjs`**

`onQaDeployed` recorre `['Todo', 'In Progress']` en ese orden; para cada `fromStatus` llama a `itemsWithMerge` y `selectDeployedIssues` como hoy y mueve a `statusFor({ type: 'qa_deployed' })`. Actualizar el comentario de la función.

- [ ] **Step 4: Correr las pruebas**

Run: `cd scripts/project-status && node --test "test/*.test.mjs"`
Expected: PASS, incluida la de idempotencia y la de `--on-release`.

- [ ] **Step 5: Commit**

```bash
git add scripts/project-status/src/cli.mjs scripts/project-status/test/cli.test.mjs
git commit -m "fix(ci): catch up todo issues when their merge reaches qa (#109)"
```

### Task 4: Documentación y verificación final

**Files:**

- Modify: `CLAUDE.md` (sección "Estados del tablero")

- [ ] **Step 1: Texto**

`Todo → In Progress (PR abierto hacia \`qa\` o apilado sobre otro PR) → QA (merge en \`qa\` desplegado; también recupera tarjetas que se quedaron en Todo) → Done (release a \`main\`; la issue se cierra).`

- [ ] **Step 2: Verificación**

Run: `pnpm --filter @card-checkout/project-status test:cov`, `pnpm exec prettier --check .`, `pnpm lint`, `node scripts/content-guard/src/cli.mjs --staged`, `pnpm readme:check`.
Expected: todo en verde (en Node 24 local, con `npm_config_engine_strict=false`).

- [ ] **Step 3: Commit, push y PR**

```bash
git add CLAUDE.md
git commit -m "docs(repo): describe board moves for stacked pull requests (#109)"
git push -u origin fix/109-board-stacked-prs
```

PR hacia `qa` con `Closes #109`, qué cambió, cómo se probó (✅/❌/⏭️) y el límite de 100 PR cerrados. Revisión con `code-reviewer` antes de marcarlo listo.
