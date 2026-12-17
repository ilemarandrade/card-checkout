import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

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
\`\`\``;

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Card Checkout API')
    .setVersion('1.0.0')
    .setDescription(DESCRIPTION)
    .addTag('Health', 'Estado del servicio.')
    .addTag('Products', 'Catálogo de productos (paginado).')
    .addTag('Stock', 'Unidades disponibles de un producto.')
    .addTag('Checkout', 'Configuración del pago: tarifas y aceptación de términos.')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/docs-json' });
}
