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

export function renderEr(schema) {
  if (!schema) return PLACEHOLDER;
  const models = parseModels(schema);
  const names = new Set(models.map((model) => model.name));
  const entities = models.map((model) => {
    const attributes = model.fields
      .filter((field) => !names.has(field.type) && !field.list)
      .map((field) => {
        const key = field.rest.includes('@id')
          ? ' PK'
          : field.rest.includes('@unique')
            ? ' UK'
            : '';
        return `    ${field.type} ${field.field}${key}`;
      });
    return `  ${model.name} {\n${attributes.join('\n')}\n  }`;
  });
  const relations = models.flatMap((model) =>
    model.fields
      .filter((field) => names.has(field.type) && field.rest.includes('fields:'))
      .map(
        (field) =>
          `  ${model.name} }o--${field.optional ? 'o|' : '||'} ${field.type} : "${field.field}"`,
      ),
  );
  return ['```mermaid', 'erDiagram', ...entities, ...relations, '```'].join('\n');
}
