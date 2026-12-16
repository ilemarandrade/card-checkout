# ADR 0006: el ambiente QA vive fuera de AWS

- Estado: aceptada
- Contexto: spec §7.1, tarea 29 del plan

## Contexto

Cada merge a `qa` debe desplegarse solo para probar la integración de punta a punta. Un segundo ambiente en AWS (Fargate, ALB, RDS, CloudFront) tendría un costo fijo mensual que el proyecto no justifica para un ambiente de pruebas.

## Decisión

QA corre en servicios gratuitos o de crédito incluido:

- **API y Postgres 16** en Railway (proyecto `card-checkout-qa`), desplegados con `railway.json` y el mismo `apps/api/Dockerfile` de producción.
- **Web** en Cloudflare Pages (proyecto `card-checkout-web`, direct upload). Una Pages Function (`apps/web/functions/api/[[path]].ts`) reenvía `/api/*` a Railway para que el navegador vea un solo origen, igual que en producción con CloudFront.
- El workflow `deploy-qa` despliega web y API en paralelo y termina con una prueba de humo (`/api/health` y headers de seguridad).

## Qué valida QA

- La misma imagen de contenedor que producción.
- La misma versión mayor de Postgres (16).
- El flujo completo contra el sandbox del proveedor de pagos.
- El contrato de un solo origen (`/api/*` en el mismo dominio) y los headers de seguridad.

## Qué no valida

- La infraestructura de producción: CDK, ECS Fargate, ALB, CloudFront, RDS ni IAM. Eso se verifica con el synth y las pruebas de CDK, y con el primer despliegue real.
- Rendimiento ni topología de red de AWS.

## Riesgo aceptado

Si Railway agota el crédito del plan, QA queda caído hasta que se recargue o se migre. No afecta a producción. El costo del riesgo es solo perder el despliegue automático de pruebas.

## Consecuencias

- Los secretos de QA viven en el GitHub Environment `qa` (cuentas y secretos: issue #23).
- El tablero pasa a QA tras un despliegue exitoso (issue #27).
