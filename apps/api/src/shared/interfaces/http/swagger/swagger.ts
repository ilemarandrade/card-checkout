import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

const DESCRIPTION = `API del flujo de pago con tarjeta en 5 pasos: 1) catálogo de productos, 2) datos del cliente y de la entrega, 3) resumen con el desglose, 4) pago con el proveedor de pagos y 5) resultado con el stock actualizado.

## Sobre de respuesta

Toda respuesta (éxito o error) tiene \`Content-Type: application/json\` y este cuerpo: \`status\`, \`meta\` (\`traceId\`, y \`pagination\` en listas), \`code\`, \`message\` (en español) y \`data\`. El cliente decide con \`status\` y \`code\`; \`message\` es solo para mostrar. El \`traceId\` también viaja en el header \`X-Trace-Id\`.

Éxito:
\`\`\`json
{ "status": 200, "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" }, "code": "OK", "message": "Solicitud ejecutada correctamente.", "data": { "status": "ok" } }
\`\`\`

Error:
\`\`\`json
{ "status": 404, "meta": { "traceId": "6f1c2a9e-3b7d-4e2a-9c1f-8a0b5d7e4c21" }, "code": "NOT_FOUND", "message": "El recurso no existe.", "data": null }
\`\`\`

## Flujo de pago

1. El navegador consulta la configuración del checkout y los términos que el cliente acepta.
2. El navegador tokeniza la tarjeta **directamente con el proveedor de pagos**. La API nunca recibe el número de tarjeta ni el CVC.
3. \`POST /api/transactions\` con el header \`Idempotency-Key\` (UUID v4 por intento): reserva el stock, crea la transacción \`PENDING\` y cobra con el proveedor de pagos.
4. Repetir la misma key con el mismo cuerpo devuelve la transacción existente sin cobrar de nuevo; con otro cuerpo responde 409 \`IDEMPOTENCY_CONFLICT\`.

Los montos van en centavos COP (enteros).

## Estados de la transacción

\`PENDING → APPROVED|DECLINED|VOIDED|ERROR\`

Solo \`PENDING\` puede cambiar de estado. Si el pago no se aprueba, el stock reservado se devuelve. Si el proveedor de pagos no responde, la transacción sigue \`PENDING\` y se reconcilia después.`;

/** The document metadata; shared by the live Swagger UI and the versioned openapi.json export. */
export function buildSwaggerConfig(): Omit<OpenAPIObject, 'paths'> {
  return new DocumentBuilder()
    .setTitle('Card Checkout API')
    .setVersion('1.0.0')
    .setDescription(DESCRIPTION)
    .addTag('Health', 'Estado del servicio.')
    .addTag('Products', 'Catálogo de productos (paginado).')
    .addTag('Stock', 'Unidades disponibles de un producto.')
    .addTag('Checkout', 'Configuración del pago: tarifas y aceptación de términos.')
    .addTag('Transactions', 'Cobro con tarjeta e idempotencia.')
    .addTag('Customers', 'Lectura de clientes, con el correo enmascarado.')
    .addTag('Deliveries', 'Lectura de entregas.')
    .build();
}

export function setupSwagger(app: INestApplication): void {
  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/docs-json' });
}
