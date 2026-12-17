# Resolución automática de conflictos del README — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que el worker nocturno (y cualquier sesión local) resuelva solo los conflictos de `README.md` que caen dentro de los bloques `<!-- gen:* -->`, regenerándolos con `readme:sync` y comprobándolos con `readme:check`, para que el owner no tenga que resolverlos a mano.

**Causa:** cada PR regenera `gen:coverage` (y a veces `gen:endpoints` / `gen:er`) con su propio estado. Cuando una PR se fusiona en `qa`, las demás quedan en conflicto en esas líneas. Hoy el worker, ante cualquier conflicto de merge, hace `git merge --abort` y pone `claude:blocked` (`nightly-worker/SKILL.md` §1.4 y §4.3), así que el conflicto queda para el owner. Un conflicto dentro de un bloque generado no necesita criterio humano: el contenido correcto es el que sale de regenerarlo sobre el código ya fusionado.

**Architecture:**

- **card-checkout:** un resolvedor puro (`resolveGeneratedConflicts`) que sustituye cada conflicto que cae entero dentro de un bloque `gen:*` por el lado entrante, y deja intacto cualquier otro. Se expone como modo `--resolve` del CLI de `readme-sync` (`pnpm readme:resolve`). El procedimiento completo (resolver → `test:cov` → `readme:sync` → `readme:check` → commit) se documenta en una sección nueva del `CLAUDE.md` raíz, que es lo que leen el worker y las sesiones locales.
- **claude-ops:** el worker sigue siendo genérico. Su mantenimiento (§1.4) pasa a cubrir **todos** sus PR abiertos (no solo los apilados) que estén en conflicto, y antes de bloquear un conflicto aplica el procedimiento de "Conflictos en archivos generados" si el `CLAUDE.md` del repo lo define. §4.8 añade regenerar el README al final de cada issue.

**Tech Stack:** Node 22 (`node:test`, `node:assert/strict`), pnpm 10, el CLI existente de `scripts/readme-sync`. Sin dependencias nuevas.

**Spec:** no hay documento aparte; el diseño se decidió en la sesión del 2026-12-17 y está resumido en **Causa** y **Architecture**. Complementa [`diseño del README automatizado`](../specs/2026-12-16-readme-automation-design.md).

## Global Constraints

- **Sin issue no hay trabajo:** Task 0 crea la issue en `card-checkout` (formato worker-ready; el owner revisa el borrador antes de crearla) y la añade al tablero #4. Rama `chore/<n>-readme-conflict-resolution` desde `qa`, PR hacia `qa` con `Closes #<n>`, merge commit sin squash.
- Conventional Commits en inglés con scope: `repo` para el script y el `CLAUDE.md`, `docs` si solo cambia documentación. En `claude-ops`: `feat(nightly-worker): …`, PR hacia `main`.
- Mensajes al usuario (logs del CLI, docs) en español; código e identificadores en inglés.
- Nada de rebase ni force-push; solo `git merge`.
- Nunca se escribe el nombre de la empresa evaluadora.
- No se tocan `.github/workflows/` (el CI ya corre `readme:check` después de `test:cov`).
- El worker no tiene GraphQL (`gh issue list` falla): en él se regenera con `node scripts/readme-sync/src/cli.mjs --write --only coverage,endpoints,er` (directo con `node`, para que pnpm no interprete `--only`); `gen:progress` no se regenera (ya es `checked: false`, `readme:check` lo ignora).
- `content-guard --staged` limpio en cada commit; definición de terminado del `CLAUDE.md` raíz.

## Review Focus

1. **README con CRLF** (checkout en Windows): las líneas de marcador terminan en `\r`; el resolvedor debe reconocer `<<<<<<<`, `=======`, `>>>>>>>` igual. → prueba `resolves conflicts in CRLF text` (Task 1).
2. **Estilo `diff3`/`zdiff3`** (`merge.conflictStyle`): aparece una sección `|||||||` con la base entre `<<<<<<<` y `=======`; hay que descartarla, no mezclarla con el resultado. → prueba `drops the diff3 base section` (Task 1).
3. **Conflicto que incluye una línea de marcador `<!-- gen:x -->` o `<!-- /gen:x -->`** (p. ej. dos PR que añaden bloques distintos en el mismo sitio): no es seguro; debe quedar sin resolver y el CLI debe fallar. → prueba `leaves a hunk that contains a gen marker unresolved` (Task 1).
4. **Un conflicto dentro de un bloque y otro en la narrativa en el mismo archivo:** no se debe escribir nada a medias; `--resolve` falla con exit 1 y el README queda tal cual. → prueba `--resolve refuses to write when any hunk is outside a block` (Task 2).
5. **README sin conflictos** (el worker lo corre por si acaso): exit 0 y sin escritura. → prueba `--resolve without conflicts is a no-op` (Task 2).

---

### Task 0: Issue en card-checkout

- [ ] **Step 1:** Redactar la issue `chore(repo): auto-resolve readme conflicts inside generated blocks` con las secciones Contexto, Cómo implementarla, Alcance (Tasks 1–3 de este plan), Criterios de aceptación (las pruebas de Tasks 1–2 y la sección de Task 3), Fuera de alcance (claude-ops, workflows de CI, `gen:progress`), `## Depende de` Nada. Etiquetas `area:repo`, `type:chore`, `priority:p1`, `size:s`; milestone S1 Catálogo.
- [ ] **Step 2:** Pasar el cuerpo por `node scripts/content-guard/src/cli.mjs --message <archivo>` → exit 0.
- [ ] **Step 3:** Mostrar el borrador al owner y crearla solo con su visto bueno; `gh project item-add 4`; fila nueva en `.local/roadmap.md` y entrada en su registro de cambios.

### Task 1: Resolvedor de conflictos en bloques generados

**Files:**

- Create: `scripts/readme-sync/src/conflicts.mjs`
- Test: `scripts/readme-sync/test/conflicts.test.mjs`

**Interfaces:**

- Consumes: el formato de marcadores de `blocks.mjs` (`<!-- gen:name -->` … `<!-- /gen:name -->`, regex `MARKER`). Exportar `MARKER` desde `blocks.mjs` para no duplicarla.
- Produces:

  ```js
  /**
   * @param {string} text  README con EOL ya normalizado o con CRLF
   * @returns {{ text: string, resolved: string[], unresolved: number }}
   *   resolved: nombres de los bloques cuyos conflictos se resolvieron (sin repetir, en orden de aparición)
   *   unresolved: cantidad de conflictos que se dejaron intactos
   */
  export function resolveGeneratedConflicts(text)
  ```

  Regla: un conflicto es la secuencia `<<<<<<< …` / (`||||||| …` / base)? / `=======` / `>>>>>>> …`. Si **todas** sus líneas están dentro del cuerpo de un único bloque `gen:*` abierto antes del conflicto y cerrado después, y ninguna línea del conflicto es un marcador `gen`, se sustituye por el lado entrante (entre `=======` y `>>>>>>>`). Cualquier otro conflicto se copia sin cambios. Lado entrante = lo que se está fusionando (`origin/qa` o la rama del padre): es el más nuevo, y de todos modos el bloque se regenera después.

- [ ] **Step 1: Escribir las pruebas que fallan** en `conflicts.test.mjs`:
  - `resolves a conflict inside gen:coverage with the incoming side` — entrada con `<!-- gen:coverage -->`, un conflicto `ours-cov` / `theirs-cov`, cierre; espera `text` con `theirs-cov`, sin `<<<<<<<` ni `ours-cov`, `resolved: ['coverage']`, `unresolved: 0`.
  - `leaves a conflict in the narrative untouched` — conflicto fuera de bloques; espera `text === input`, `resolved: []`, `unresolved: 1`.
  - `resolves conflicts in two different blocks` — uno en `gen:coverage` y otro en `gen:er`; espera `resolved: ['coverage', 'er']`.
  - `drops the diff3 base section` — conflicto con `||||||| base` / `base-cov`; el resultado no contiene `base-cov` ni `|||||||`.
  - `leaves a hunk that contains a gen marker unresolved` — el lado entrante incluye `<!-- /gen:coverage -->`; espera `unresolved: 1` y texto sin cambios.
  - `resolves conflicts in CRLF text` — mismo caso que el primero con `\r\n`; espera `resolved: ['coverage']`.
  - `returns the text unchanged when there are no conflicts` — `resolved: []`, `unresolved: 0`.
- [ ] **Step 2: Correr y ver que fallan:** `node --test scripts/readme-sync/test/conflicts.test.mjs` → FAIL (`Cannot find module '../src/conflicts.mjs'`).
- [ ] **Step 3: Implementar `resolveGeneratedConflicts`** en `conflicts.mjs`: recorrido por líneas (`normalizeEol` primero), llevando el bloque `gen` abierto según las líneas que están fuera de conflictos.
- [ ] **Step 4: Correr y ver que pasan:** `node --test scripts/readme-sync/test/*.test.mjs` → todas en verde.
- [ ] **Step 5: Commit:** `git add scripts/readme-sync && git commit -m "feat(repo): resolve readme conflicts inside generated blocks"` (con `(#<n>)` si cabe).

### Task 2: Modo `--resolve` del CLI y script `readme:resolve`

**Files:**

- Modify: `scripts/readme-sync/src/cli.mjs`
- Modify: `package.json` (raíz): `"readme:resolve": "node scripts/readme-sync/src/cli.mjs --resolve"`
- Test: `scripts/readme-sync/test/cli.test.mjs`

**Interfaces:**

- Consumes: `resolveGeneratedConflicts(text)` de Task 1.
- Produces: `run({ argv: ['--resolve'], readme, log })` →
  - sin conflictos: `0`, sin escribir;
  - todos dentro de bloques: escribe el texto resuelto, loguea `Conflictos resueltos en: gen:coverage, gen:er. Ahora corre "pnpm test:cov" y "pnpm readme:sync".`, devuelve `0`;
  - alguno fuera: no escribe, loguea `README.md tiene N conflicto(s) fuera de los bloques gen:*; resuélvelos a mano.`, devuelve `1`.
  - `--resolve` es excluyente con `--write` y `--check`: el chequeo de uso pasa de `write === check` a "exactamente uno de los tres"; el texto de uso pasa a `Uso: readme-sync (--write | --check | --resolve) [--only <bloque,...>]`. `--resolve` no regenera bloques (eso lo hace `--write` después de `test:cov`).

- [ ] **Step 1: Escribir las pruebas que fallan** en `cli.test.mjs` (con el `setup` existente):
  - `--resolve fixes conflicts inside blocks and writes once` — exit 0, `writes === 1`, sin `<<<<<<<`, log menciona `gen:coverage`.
  - `--resolve refuses to write when any hunk is outside a block` — un conflicto en bloque y otro en narrativa: exit 1, `writes === 0`, log con `1 conflicto`.
  - `--resolve without conflicts is a no-op` — exit 0, `writes === 0`.
  - `rejects --resolve combined with --write` — exit 2 y log con `Uso:`.
- [ ] **Step 2: Correr y ver que fallan:** `node --test scripts/readme-sync/test/cli.test.mjs` → FAIL en las 4 nuevas.
- [ ] **Step 3: Implementar el modo** en `run()` y añadir el script en `package.json`.
- [ ] **Step 4: Verificar:** `node --test scripts/readme-sync/test/*.test.mjs` → verde; `pnpm lint`, `pnpm exec prettier --check .` → limpios.
- [ ] **Step 5: Prueba real en una rama desechable:** crear dos ramas desde `qa` que cambien distinto `gen:coverage`, fusionar una en la otra, `pnpm readme:resolve` → exit 0; `pnpm test:cov && pnpm readme:sync && pnpm readme:check` → exit 0. Borrar las ramas.
- [ ] **Step 6: Commit:** `git commit -m "feat(repo): add readme:resolve to fix generated-block conflicts"`.

### Task 3: Procedimiento en card-checkout

**Files:**

- Modify: `CLAUDE.md` (raíz): sección nueva `## Conflictos en archivos generados` después de `## Pilas de PR`; línea nueva en `## Comandos`: `pnpm readme:resolve # resuelve conflictos de README.md dentro de los bloques gen:*`.
- Modify: `.claude/skills/issue-workflow/SKILL.md`: donde dice "si la rama base avanzó, `git merge`", remitir a esa sección.
- Modify: `README.md`: en la narrativa del README automatizado (línea "Los datos … se generan entre marcadores"), una frase sobre `pnpm readme:resolve`. Después, `pnpm readme:sync` sin diff.

Contenido exacto de la sección (lo que el worker va a seguir):

```markdown
## Conflictos en archivos generados

Al traer `qa` o la rama de un padre (`git merge`), un conflicto en `README.md` dentro de un bloque `<!-- gen:* -->` no se resuelve a mano: se regenera.

1. Si el único archivo en conflicto es `README.md`: `pnpm readme:resolve`. Si falla (hay conflictos fuera de los bloques), `git merge --abort` y se trata como cualquier conflicto (en el worker, `claude:blocked`).
2. `pnpm test:cov`.
3. `pnpm readme:sync` (en el worker: `node scripts/readme-sync/src/cli.mjs --write --only coverage,endpoints,er`, porque no tiene GraphQL).
4. `pnpm readme:check` → exit 0.
5. `git add README.md && git commit --no-edit` y push.

Cualquier otro archivo en conflicto se resuelve a mano o bloquea la issue.
```

- [ ] **Step 1:** Escribir la sección, la línea de `## Comandos`, el ajuste del skill y la frase del README.
- [ ] **Step 2: Verificar:** `pnpm exec prettier --check .`, `pnpm readme:check`, `node scripts/content-guard/src/cli.mjs --staged` → limpios.
- [ ] **Step 3: Commit:** `git commit -m "docs(repo): document how to resolve generated readme conflicts"`; push; `code-reviewer`; PR listo hacia `qa` con `Closes #<n>`.

### Task 4: Worker nocturno en claude-ops

Se hace **después** de que la PR de Tasks 1–3 esté en `qa` (sin `readme:resolve` en el repo, el procedimiento no existe y el worker seguiría bloqueando). Rama `feat/generated-conflicts` desde `main` de `claude-ops` (el checkout local está en una rama ya fusionada: `git fetch && git switch -c feat/generated-conflicts origin/main`).

**Files:**

- Modify: `.claude/skills/nightly-worker/SKILL.md`
- Modify: `README.md` de `claude-ops` (si describe el mantenimiento)

Cambios exactos:

- [ ] **Step 1: §1.4 pasa a "Mantenimiento de PRs abiertos"**, en dos partes:
  - **Todos los PR abiertos del worker** (issue con `claude:pr-open`, `claude:stacked` o `claude:in-progress`): si `gh pr view <n> --json mergeable --jq .mergeable` es `CONFLICTING`, `git merge origin/<base del PR>`. Si hay conflicto, sigue la sección "Conflictos en archivos generados" del `CLAUDE.md` del repo si existe; si la sección no existe o su procedimiento falla, `git merge --abort`, `claude:blocked` y comentario. Si queda en verde, push.
  - **Pilas:** las reglas actuales (padre fusionado / padre con commits nuevos / pasar a `claude:pr-open` / padre cerrado), con el mismo tratamiento de conflictos.
  - Anotar cada acción en el resumen (sección nueva "Mantenimiento", con "conflicto del README resuelto en PR <enlace>").
- [ ] **Step 2: §4.3** (rama existente o pila con `git merge`): "Si el merge da conflicto, aplica primero la sección de conflictos en archivos generados del `CLAUDE.md` del repo; solo si no aplica o falla, aborta y bloquea".
- [ ] **Step 3: §4.8:** después de las verificaciones, "si el `CLAUDE.md` del repo define comandos para regenerar archivos (p. ej. `readme:sync`), córrelos y haz commit del resultado antes de pasar el PR a listo".
- [ ] **Step 4: Formato del resumen (§5):** añadir la sección `**Mantenimiento**` con `- <repo>#<n> PR <enlace>: <merge de qa | conflicto del README resuelto | bloqueado: motivo>`.
- [ ] **Step 5: Verificar:** leer el `SKILL.md` completo de corrido; comprobar que la regla 2 ("nunca hagas merge") sigue hablando de fusionar PR y no contradice `git merge` en ramas propias (si hace falta, aclarar "nunca fusiones un PR").
- [ ] **Step 6: Commit y PR:** `git commit -m "feat(nightly-worker): resolve generated-file conflicts and maintain all open prs"`, push, PR hacia `main`.

### Task 5: Prueba de punta a punta

- [ ] **Step 1:** Con dos PR del worker abiertas hacia `qa` que tocan `gen:coverage`, fusionar una (owner).
- [ ] **Step 2:** Correr el worker ("Run now" en la rutina). Esperado: la otra PR recibe un commit de merge con el README regenerado, `readme:check` en verde en el CI, y el resumen de la noche lo anota en "Mantenimiento".
- [ ] **Step 3:** Si falla, anotar en el resumen y abrir issue con el caso.
