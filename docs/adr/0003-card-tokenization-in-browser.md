# ADR 0003: la tarjeta se tokeniza en el navegador

- Estado: aceptada
- Contexto: spec §5.4, §6.4 y §13 (decisión 3)

## Contexto

Recibir el número de la tarjeta y el CVC en nuestra API ampliaría el alcance de seguridad (PCI) y nos haría responsables de guardarlos o filtrarlos en logs. El proveedor de pagos ofrece tokenización con una llave pública pensada para llamarse desde el navegador.

## Decisión

- El front obtiene la configuración del checkout (`GET /api/checkout/config`) y tokeniza la tarjeta **directamente con el proveedor de pagos**, con la llave pública.
- La API solo recibe el token (más producto, cantidad, datos de entrega y la aceptación de términos). El número y el CVC nunca llegan a la API.
- En el front, el número y el CVC solo existen en el estado del formulario y se descartan al tokenizar.
- En `localStorage` (clave `cc:checkout:v1`) se guarda una lista blanca explícita: el token, la marca y los últimos 4 dígitos, además de los datos de cliente y entrega. Nunca el número, el CVC ni la fecha de vencimiento.
- La llave privada y el secreto de integridad solo viven en el backend.

## Alternativas

- **Enviar la tarjeta a nuestra API y tokenizar desde el servidor.** Es más simple en el front, pero la API manejaría datos de tarjeta y entraría en alcance PCI.
- **Formulario alojado por el proveedor (redirección).** Reduce más el alcance, pero rompe la experiencia de modal en la SPA que pide el enunciado.

## Consecuencias

- Si el usuario refresca en el paso 2 sin token, debe reingresar la tarjeta; el resto del formulario se conserva.
- Un fallo de tokenización se resuelve en el front ("No pudimos validar tu tarjeta." con "Reintentar") sin tocar la API.
- Las pruebas verifican que el estado persistido nunca contiene el número ni el CVC.
