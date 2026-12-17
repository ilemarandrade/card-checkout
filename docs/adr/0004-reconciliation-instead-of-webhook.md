# ADR 0004: consulta periódica y conciliador en vez de webhook

- Estado: aceptada
- Contexto: spec §5.4 y §13 (decisiones 4 y 11)

## Contexto

El proveedor de pagos puede devolver `PENDING` al crear el pago y resolverlo después. Hay que enterarse del estado final para actualizar la entrega y el stock, incluso si el usuario cierra la pestaña o el proveedor tarda o falla.

## Decisión

- **Polling del front:** la SPA consulta `GET /api/transactions/:id` cada 2 s, hasta 60 s. Si sigue `PENDING`, muestra "Pago en verificación" con la referencia.
- **Consulta bajo demanda:** si la transacción está `PENDING`, `GetTransactionStatus` consulta al proveedor y aplica el estado final.
- **Conciliador:** un job de la API (`@nestjs/schedule`, cada 5 min) toma las transacciones `PENDING` con más de 5 min. Con `providerTransactionId`, consulta al proveedor; sin él y con más de 15 min, busca por `reference` y, si no existe, pasa a `ERROR` y libera el stock.
- **Atomicidad:** todos los caminos usan `applyFinalStatus`, una actualización condicional `WHERE status = 'PENDING'`. Por eso el conciliador no necesita locking distribuido, aunque corran dos tareas durante un despliegue.
- Un timeout, un 429, un 5xx o una red caída no liberan stock: la transacción sigue `PENDING` hasta saber si hubo cobro.
- **El webhook queda fuera de alcance.**

## Alternativas

- **Webhook del proveedor.** Avisa al instante, pero exige un endpoint público firmado, manejo de reintentos y de orden, y una URL pública estable que el sandbox pueda alcanzar. Con la consulta periódica alcanza.
- **Solo polling del front.** Si el usuario cierra la pestaña, el stock quedaría reservado para siempre.
- **Locking distribuido para el conciliador.** Más piezas que operar, y la actualización condicional ya hace seguro correr dos procesos a la vez.

## Consecuencias

- El estado final puede tardar hasta unos minutos en reflejarse si el usuario se va y el proveedor demora.
- El backend depende de que el proveedor de pagos permita consultar por id y por referencia.
- Se podría añadir un webhook más adelante sin cambiar el modelo, porque ya existe `applyFinalStatus`.
