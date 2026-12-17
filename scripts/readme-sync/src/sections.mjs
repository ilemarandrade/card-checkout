export const REQUIRED_SECTIONS = [
  'Descripción',
  'Mapa de la rúbrica',
  'Tecnologías',
  'URLs desplegadas',
  'Cómo probar',
  'Swagger',
  'Arquitectura',
  'Modelo de datos',
  'Flujo de pago',
  'Decisiones',
  'Flujo de trabajo',
  'Cómo correr en local',
  'Cobertura',
  'Seguridad',
  'Uso de IA',
];

const normalize = (heading) =>
  heading
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .trim()
    .toLowerCase();

/** Required titles with no matching `##` heading (icons and case are ignored). */
export function missingSections(readme, required = REQUIRED_SECTIONS) {
  const headings = new Set(
    [...readme.matchAll(/^##\s+(.+)$/gm)].map((match) => normalize(match[1])),
  );
  return required.filter((title) => !headings.has(normalize(title)));
}
