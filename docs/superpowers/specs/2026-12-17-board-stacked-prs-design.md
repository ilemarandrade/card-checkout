# Tablero con PR apilados

Issue: #109.

## Intención

Que la tarjeta de una issue avance sola en el tablero también cuando su PR está apilado: "In Progress" al abrirse el PR, "QA" cuando su merge llega a `qa` y se despliega. Sin pasos manuales, para el worker, el owner y las sesiones locales por igual.

## Objetivos

- Un PR apilado (base = rama del padre) pone su issue en "In Progress".
- Al desplegar a QA, una issue pasa a "QA" si su PR se fusionó y el merge está en lo desplegado, sea cual sea la base del PR al fusionarse.
- Una tarjeta que se quedó atrás en "Todo" se pone al día en el siguiente despliegue.

## No objetivos

- Job periódico de reconciliación.
- Cambiar el worker nocturno o `issue-workflow`.
- Cambiar el paso a "Done" (sigue siendo "QA" → "Done" al release).

## Anti-objetivos

- Que un PR hacia `main` (release) mueva issues a "In Progress".
- Que una issue suba a "QA" sin que su merge esté en el sha desplegado.

## Restricciones

- `scripts/project-status` en ESM sin dependencias, pruebas con `node --test`.
- Tocar `.github/workflows/` lo autoriza la issue #109.

## Enfoques

1. **Corregir la automatización** (elegido): el workflow escucha PR de todas las bases menos `main`, `statusFor` marca "In Progress" para esas bases, `mergedQaPrFor` busca sin filtrar por base y `onQaDeployed` revisa "Todo" e "In Progress". Funciona para todos sin cambiar instrucciones.
2. **Que quien abre el PR apilado mueva la tarjeta a mano** (worker o sesión): depende de acordarse, que es lo que falló, y el worker necesitaría `PROJECT_TOKEN`.
3. **Job periódico que recalcule el tablero**: robusto, pero añade otra pieza para algo que el despliegue ya resuelve.

## Diseño

- `.github/workflows/project-status.yml`: `pull_request` con `branches-ignore: [main]` en lugar de `branches: [qa]`.
- `transitions.mjs`: `pr_opened` → "In Progress" si `baseRef !== 'main'`; con `main`, `null`.
- `github.mjs`: `mergedQaPrFor(issue)` lista PR cerrados de cualquier base y devuelve el fusionado cuyo cuerpo cierra la issue. Se mantiene el nombre por compatibilidad o se renombra a `mergedPrFor` (decisión del implementador). Lo que garantiza que llegó a `qa` es `isAncestor(mergeSha, sha desplegado)`, que ya existe.
- `cli.mjs`: `onQaDeployed` junta los items de "Todo" y de "In Progress" y aplica `selectDeployedIssues` a cada grupo con su `fromStatus`.
- `CLAUDE.md`: "In Progress (PR abierto hacia `qa` o apilado)".

## Para el implementador

- Paginación de PR cerrados: hoy se piden 100; mantenerlo salvo que las pruebas pidan más.
- Pruebas: cubrir cada criterio de la issue con dobles de `github` y `board` como en `test/cli.test.mjs`.
