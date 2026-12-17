# ADR 0002: CloudFront delante del ALB

- Estado: aceptada
- Contexto: spec §4 y §13 (decisión 1)

## Contexto

La API corre en ECS Fargate detrás de un ALB y la SPA en S3. El proyecto no tiene dominio, así que el ALB no puede tener un certificado propio, y el navegador necesita HTTPS para tokenizar la tarjeta y usar la SPA.

## Decisión

CloudFront va delante de todo: `/*` va a S3 y `/api/*` va al ALB.

- HTTPS sin dominio, con el certificado de CloudFront.
- Un solo origen para el navegador: no hay CORS en producción.
- Los headers de seguridad se aplican en un solo lugar.
- **Limitación conocida:** el tramo CloudFront → ALB va por HTTP, porque sin dominio no hay certificado para el ALB. Para cerrarlo, el security group del ALB solo acepta la _managed prefix list_ de CloudFront y el ALB exige además un header secreto que CloudFront añade al origen.

## Alternativas

- **App Runner.** Se descarta porque su disponibilidad para cuentas nuevas no es segura.
- **Exponer el ALB directamente.** Obliga a resolver HTTPS y CORS por separado y deja la API accesible sin pasar por los headers de seguridad.
- **API Gateway y Lambda.** Resuelve HTTPS, pero cambia el modelo de despliegue y de datos ya elegido (contenedor y PostgreSQL).

## Consecuencias

- El tráfico entre CloudFront y el ALB no va cifrado, aunque queda dentro de la red de AWS y restringido a CloudFront por la prefix list y el header secreto. Se acepta y se documenta en el README.
- Quien conozca el header secreto y pueda alcanzar el ALB podría saltarse CloudFront; por eso el header vive en Secrets Manager y no en el código.
- El ambiente QA no replica esta topología ([ADR 0006](0006-qa-environment-off-aws.md)): usa una Pages Function para mantener el mismo origen.
