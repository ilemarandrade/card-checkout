export const PLACEHOLDER = '🚧 Próximamente · Etapa S1';

const STAGES = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'];
const IN_FLIGHT_LABELS = ['claude:in-progress', 'claude:pr-open'];
const COVERAGE_MINIMUM = 85;

const bar = (done, total, width = 10) => {
  const filled = total === 0 ? 0 : Math.round((done / total) * width);
  return `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`;
};
const escapeCell = (text) => String(text ?? '').replace(/\|/g, '\\|');

export function renderProgress(issues) {
  const rows = STAGES.map((stage) => {
    const own = issues.filter((issue) => issue.milestone?.title.startsWith(`${stage} `));
    const done = own.filter((issue) => issue.state === 'CLOSED').length;
    const inFlight = own.some(
      (issue) =>
        issue.state === 'OPEN' &&
        issue.labels.some((label) => IN_FLIGHT_LABELS.includes(label.name)),
    );
    const icon = own.length > 0 && done === own.length ? '✅' : done > 0 || inFlight ? '🔵' : '🚧';
    const name = own[0]?.milestone.title ?? `${stage} · por definir`;
    return { icon, name, done, total: own.length };
  });
  const done = rows.reduce((sum, row) => sum + row.done, 0);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return [
    `**Avance general:** \`${bar(done, total)}\` ${done}/${total} issues cerradas`,
    '',
    '| Etapa | Estado | Avance |',
    '| --- | :---: | --- |',
    ...rows.map(
      (row) =>
        `| ${escapeCell(row.name)} | ${row.icon} | \`${bar(row.done, row.total)}\` ${row.done}/${row.total} |`,
    ),
    '',
    '✅ completa · 🔵 en curso · 🚧 pendiente',
  ].join('\n');
}

const METRICS = [
  ['lines', 'Líneas'],
  ['branches', 'Ramas'],
  ['functions', 'Funciones'],
  ['statements', 'Sentencias'],
];

export function renderCoverage({ api = null, web = null } = {}) {
  const row = (label, summary) => {
    if (!summary) return `| ${label} | ${PLACEHOLDER} | | | |`;
    const cells = METRICS.map(([key]) => {
      const pct = summary.total[key].pct;
      return `${pct} % ${pct >= COVERAGE_MINIMUM ? '✅' : '❌'}`;
    });
    return `| ${label} | ${cells.join(' | ')} |`;
  };
  return [
    `| Workspace | ${METRICS.map(([, label]) => label).join(' | ')} |`,
    '| --- | ---: | ---: | ---: | ---: |',
    row('API', api),
    row('Web', web),
    '',
    `Umbral mínimo: ${COVERAGE_MINIMUM} %.`,
  ].join('\n');
}

export function renderEndpoints(openapi) {
  if (!openapi) return PLACEHOLDER;
  const rows = Object.entries(openapi.paths ?? {}).flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([method]) => ['get', 'post', 'put', 'patch', 'delete'].includes(method))
      .map(([method, operation]) => ({
        path,
        method: method.toUpperCase(),
        summary: operation.summary,
      })),
  );
  rows.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
  return [
    '| Método | Ruta | Resumen |',
    '| --- | --- | --- |',
    ...rows.map(
      (row) => `| \`${row.method}\` | \`${escapeCell(row.path)}\` | ${escapeCell(row.summary)} |`,
    ),
  ].join('\n');
}

function parseModels(schema) {
  return [...schema.matchAll(/^model\s+(\w+)\s*\{([^}]*)\}/gm)].map(([, name, body]) => ({
    name,
    fields: body
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('//') && !line.startsWith('@@'))
      .map((line) => {
        const match = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/);
        if (!match) throw new Error(`modelo ${name}: no se entiende la línea "${line}"`);
        const [, field, type, list, optional, rest] = match;
        return { field, type, list: Boolean(list), optional: Boolean(optional), rest };
      }),
  }));
}

/** FK column names of a model, read from its `@relation(fields: [...])` lines. */
function foreignKeysOf(model, names) {
  return new Set(
    model.fields
      .filter((field) => names.has(field.type) && field.rest.includes('fields:'))
      .flatMap((field) => field.rest.match(/fields:\s*\[([^\]]*)\]/)[1].split(','))
      .map((column) => column.trim()),
  );
}

function entityBlock(model, names, columnsOf) {
  const foreign = foreignKeysOf(model, names);
  const attributes = model.fields
    .filter((field) => !names.has(field.type) && !field.list)
    .map((field) => {
      const keys = [
        field.rest.includes('@id') ? 'PK' : null,
        foreign.has(field.field) ? 'FK' : null,
        field.rest.includes('@unique') ? 'UK' : null,
      ].filter(Boolean);
      return { field, keys };
    })
    .filter(({ keys }) => columnsOf === 'all' || keys.includes('PK') || keys.includes('FK'))
    .map(
      ({ field, keys }) =>
        `    ${field.type} ${field.field}${keys.length ? ` ${keys.join(', ')}` : ''}`,
    );
  return `  ${model.name} {\n${attributes.join('\n')}\n  }`;
}

/** One line per FK: parent on the left, "one" side first, labelled `fk → pk`. */
function relationLines(models, names) {
  return models.flatMap((model) =>
    model.fields
      .filter((field) => names.has(field.type) && field.rest.includes('fields:'))
      .map((field) => {
        const fk = field.rest.match(/fields:\s*\[([^\]]*)\]/)[1].trim();
        const pk = field.rest.match(/references:\s*\[([^\]]*)\]/)[1].trim();
        const target = models.find((candidate) => candidate.name === field.type);
        const unique = model.fields.some(
          (column) => column.field === fk && column.rest.includes('@unique'),
        );
        const parent = field.optional ? '|o' : '||';
        const child = unique ? 'o|' : 'o{';
        return `  ${target.name} ${parent}--${child} ${model.name} : "${model.name}.${fk} → ${target.name}.${pk}"`;
      }),
  );
}

function erDiagram(models, names, columnsOf) {
  const entities = models.map((model) => entityBlock(model, names, columnsOf));
  return ['```mermaid', 'erDiagram', ...entities, ...relationLines(models, names), '```'].join(
    '\n',
  );
}

/**
 * Two diagrams: the relations (only PK and FK columns, every line labelled `fk → pk`)
 * and, folded, the same entities with all their columns.
 */
export function renderEr(schema) {
  if (!schema) return PLACEHOLDER;
  const models = parseModels(schema);
  const names = new Set(models.map((model) => model.name));
  return [
    '**Relaciones** (`PK` llave primaria, `FK` llave foránea, `UK` única; cada línea dice `columna FK → columna PK`):',
    '',
    erDiagram(models, names, 'keys'),
    '',
    '<details>',
    '<summary>Ver todas las columnas</summary>',
    '',
    erDiagram(models, names, 'all'),
    '',
    '</details>',
  ].join('\n');
}
