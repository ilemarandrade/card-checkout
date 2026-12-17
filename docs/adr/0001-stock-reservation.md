# ADR 0001: el stock se reserva al crear la transacción

- Estado: aceptada
- Contexto: spec §5.4 y §13 (decisión 2)

## Contexto

El enunciado pide actualizar el stock al completar el pago. Si el stock se descontara solo al final, dos clientes podrían pagar la última unidad a la vez y se vendería dos veces. Además, el pago no se resuelve en el mismo instante: puede quedar `PENDING` mientras el proveedor de pagos responde.

## Decisión

- Al crear la transacción, dentro de una sola transacción de base de datos, se reserva el stock con `UPDATE … SET stock = stock - q WHERE id = ? AND stock >= q`. Si la sentencia afecta 0 filas, la API responde `409` (`OutOfStock`).
- Si el pago termina en `DECLINED`, `VOIDED` o `ERROR`, el stock se devuelve. Si termina en `APPROVED`, el descuento queda firme.
- La transición de estado usa `applyFinalStatus`, una actualización condicional `WHERE status = 'PENDING'`: solo quien la gana toca la entrega y el stock. Así el polling del front, el conciliador y dos tareas durante un despliegue no devuelven el stock dos veces.
- Un timeout o una caída del proveedor nunca libera el stock: la transacción sigue `PENDING` hasta saber qué pasó ([ADR 0004](0004-reconciliation-instead-of-webhook.md)).

## Alternativas

- **Descontar solo al aprobar el pago.** Cumple el texto del enunciado al pie de la letra, pero permite sobreventa entre el momento de crear el pago y el de aprobarlo.
- **Bloqueo pesimista de la fila del producto durante todo el pago.** Evita la sobreventa, pero mantiene una transacción de base de datos abierta mientras se espera a un servicio externo.

## Consecuencias

- "Actualizar el stock al completar el pago" se cumple: al aprobarse queda descontado y al fallar se devuelve.
- Una reserva abandonada (por ejemplo, el usuario cierra la pestaña) la resuelve el conciliador, así que el stock no queda bloqueado para siempre.
- Mientras el pago está `PENDING`, el stock mostrado ya descuenta la reserva.
