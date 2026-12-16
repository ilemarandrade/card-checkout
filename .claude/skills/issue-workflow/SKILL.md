---
name: issue-workflow
description: Flujo para implementar una issue de card-checkout: rama desde qa, TDD, verificaciones, revisión y PR hacia qa. Úsalo cuando te pidan trabajar una issue por número.
---

# Flujo de issue

1. `gh issue view <n>`: lee alcance, criterios y dependencias. Si falta algo no decidido, comenta 2–4 opciones y pon `claude:blocked`.
2. `git fetch origin` y crea la rama `<type>/<n>-<slug>` desde `origin/qa`.
3. TDD por pasos (`superpowers:test-driven-development`); commits convencionales pequeños.
4. Verifica: `npm run lint`, `npm run typecheck` y `npm run test:cov`; además `node scripts/content-guard/src/cli.mjs --staged`.
5. `superpowers:requesting-code-review` con el agente `code-reviewer`.
6. `gh pr create --base qa` usando la plantilla, con `Closes #<n>`. Merge commit, sin squash.

Reglas del repo: `CLAUDE.md`. Las issues `[manual]` no se tocan.
