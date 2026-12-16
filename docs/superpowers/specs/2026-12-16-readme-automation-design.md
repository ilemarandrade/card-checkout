# Diseño: README automatizado

> Estado: aprobado en conversación · Fecha: 2026-12-16 · Tamaño: pequeño

## Intención y porqué

El README vale 5 puntos de la rúbrica y es lo primero que lee el revisor. Hoy no existe. Debe crecer con cada issue, ser agradable de leer (iconos, estructura clara) y mostrar el orden y la ingeniería del proyecto. Debe cubrir: qué es, cómo correrlo en local, cómo se despliega, arquitectura, decisiones y calidad.

## Metas, no-metas, anti-metas

- **Metas:** README siempre al día; secciones obligatorias del spec §9.4; avance por etapa visible.
- **No-metas:** sitio de documentación aparte; traducción a otros idiomas.
- **Anti-metas:** datos que se desactualizan en silencio; que el nombre de la empresa evaluadora aparezca (lo cubre `content-guard`); README generado y sin voz.

## Restricciones

- Español; código e identificadores en inglés.
- Sin issue no hay trabajo: esto se implementa en issues propias.
- Sin dependencias nuevas salvo necesidad (el script se escribe en Node 22 sin librerías; si hiciera falta una, se pregunta).

## Enfoques

1. **Solo regla del agente:** barato, pero los datos se desfasan sin aviso.
2. **Solo script generador:** nunca se desfasa, pero la narrativa queda mecánica y es caro de mantener.
3. **Híbrido (elegido):** narrativa escrita por el agente + datos generados entre marcadores + CI que falla si están desfasados.

## Diseño

**Narrativa (a mano, por el agente).** `README.md` con descripción, arquitectura, decisiones (enlaces a ADRs), cómo correr en local, despliegue, seguridad y uso de IA. La Definición de terminado de `CLAUDE.md` y la skill `issue-workflow` exigen actualizarla cuando la issue cambia algo visible.

**Secciones sin contenido.** Se muestran como `🚧 Próximamente · Etapa Sn`, con la hoja de ruta visible.

**Datos generados.** `scripts/readme-sync` rellena bloques entre marcadores `<!-- gen:<nombre> -->…<!-- /gen:<nombre> -->`:

| Marcador    | Fuente                                    |
| ----------- | ----------------------------------------- |
| `progress`  | issues y milestones S0–S5 (estado ✅🔵🚧) |
| `coverage`  | resumen de cobertura de Jest (api, web)   |
| `endpoints` | OpenAPI de la API                         |
| `er`        | `schema.prisma` → Mermaid ER              |

Los bloques sin fuente todavía quedan en 🚧.

**Verificación.** `readme-sync --check` corre en el job `verify` de CI y falla si algún bloque está desfasado (salvo `progress`, que depende del estado de GitHub y se refresca con `--write` al cerrar cada etapa) y si falta una sección obligatoria; `rubric-check` podrá reutilizar ese chequeo cuando exista. `content-guard` ya revisa el README.

**Estructura y estilo.** Insignias de CI y cobertura; tabla de contenidos; iconos por sección; diagramas Mermaid (arquitectura, flujo de pago, ER); bloques de comandos copiables; tabla de URLs desplegadas.

## Lo que queda al constructor

Formato exacto de las insignias, orden fino de secciones y si `progress` usa `gh` o la API REST (decisión de herramienta: si no está fijada en el plan, se comenta con opciones y se bloquea la issue).
