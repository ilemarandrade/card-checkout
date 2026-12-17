# ADR 0005: tipo `Result` propio para la programación orientada a rieles

- Estado: aceptada
- Contexto: spec §5.2 y §13 (decisión 5)

## Contexto

Los casos de uso componen pasos que pueden fallar con errores de dominio esperados (producto inexistente, sin stock, pago rechazado). Lanzar excepciones en `domain` y `application` oculta esos caminos en la firma y mezcla errores esperados con fallos inesperados.

## Decisión

- Cada caso de uso devuelve `Promise<Result<Output, DomainError>>` y se compone como pipeline con `andThen` y `andThenAsync`, sin `throw` en `domain` ni en `application`.
- `Result<T, E>` es un tipo propio, pequeño y con pruebas, en `apps/api/src/shared/domain/result.ts`. No se agrega ninguna dependencia.
- Los controladores hacen `match` del resultado: con `ok` responden 2xx; con `err`, el filtro de excepciones lo mapea al código HTTP (404, 409, 422, 502).

## Alternativas

- **Una librería (`neverthrow`, `ts-results`, `fp-ts`).** Ahorra escribir el tipo, pero añade una dependencia y una curva de aprendizaje, y el tipo propio muestra que entendemos el patrón.
- **Excepciones y `try/catch`.** Es lo habitual en Nest, pero los errores esperados no aparecen en los tipos.

## Consecuencias

- Los errores de dominio son parte de la firma de cada caso de uso y el compilador obliga a tratarlos.
- Hay que mantener el tipo y sus combinadores; el costo es bajo porque son pocas líneas.
- Los pipelines asíncronos se leen de arriba abajo con `andThenAsync`, sin anidar `await`.
