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
  return [...schema.matchAll(/^model\s+(\w+)\s*\{([^}]*)\}/gm)].map(([, name, body]) => {
    const lines = body
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('//'));
    return {
      name,
      attributes: lines.filter((line) => line.startsWith('@@')),
      fields: lines
        .filter((line) => !line.startsWith('@@'))
        .map((line) => {
          const match = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)$/);
          if (!match) throw new Error(`modelo ${name}: no se entiende la línea "${line}"`);
          const [, field, type, list, optional, rest] = match;
          return { field, type, list: Boolean(list), optional: Boolean(optional), rest };
        }),
    };
  });
}

function parseEnums(schema) {
  return [...schema.matchAll(/^enum\s+(\w+)\s*\{([^}]*)\}/gm)].map(([, name, body]) => ({
    name,
    values: body
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('//')),
  }));
}

const PRISMA_TO_POSTGRES = {
  String: 'text',
  Int: 'integer',
  BigInt: 'bigint',
  Float: 'double precision',
  Boolean: 'boolean',
  DateTime: 'timestamp(3)',
  Json: 'jsonb',
};

/** The column type as PostgreSQL stores it: `@db.X(n)` wins, then the Prisma scalar mapping. */
function postgresType(field) {
  const native = field.rest.match(/@db\.(\w+)(?:\(([^)]*)\))?/);
  if (native) {
    const names = { Uuid: 'uuid', VarChar: 'varchar', Char: 'char' };
    const name = names[native[1]] ?? native[1].toLowerCase();
    return native[2] ? `${name}(${native[2]})` : name;
  }
  return PRISMA_TO_POSTGRES[field.type] ?? field.type;
}

function defaultOf(field) {
  const match = field.rest.match(/@default\(((?:[^()]|\([^()]*\))*)\)/);
  return match ? `\`${match[1].replaceAll('"', '')}\`` : '';
}

/** `column → Target.pk` for every FK column of a model, read from its `@relation` lines. */
function referencesOf(model, names) {
  const references = new Map();
  for (const field of model.fields) {
    if (!names.has(field.type) || !field.rest.includes('fields:')) continue;
    const fk = field.rest.match(/fields:\s*\[([^\]]*)\]/)[1].trim();
    const pk = field.rest.match(/references:\s*\[([^\]]*)\]/)[1].trim();
    references.set(fk, `${field.type}.${pk}`);
  }
  return references;
}

function modelTable(model, names, enums) {
  const references = referencesOf(model, names);
  const rows = model.fields
    .filter((field) => !names.has(field.type) && !field.list)
    .map((field) => {
      const keys = [
        field.rest.includes('@id') ? 'PK' : null,
        references.has(field.field) ? 'FK' : null,
        field.rest.includes('@unique') ? 'UK' : null,
      ].filter(Boolean);
      const type = enums.has(field.type) ? `enum ${field.type}` : postgresType(field);
      const reference = references.has(field.field) ? `→ ${references.get(field.field)}` : '';
      return `| \`${field.field}\` | ${type} | ${field.optional ? 'sí' : 'no'} | ${keys.join(', ')} | ${defaultOf(field)} | ${reference} |`;
    });
  const indexes = model.attributes.map((attribute) => `- \`${attribute}\``);
  return [
    `#### ${model.name}`,
    '',
    '| Columna | Tipo | Nulo | Clave | Por defecto | Referencia |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    ...(indexes.length ? ['', 'Índices:', '', ...indexes] : []),
  ].join('\n');
}

/**
 * One table per model (PostgreSQL type, nullability, PK/FK/UK, default, `→ Target.pk`),
 * its indexes, and the enum values. `PK` primary key, `FK` foreign key, `UK` unique.
 */
export function renderEr(schema) {
  if (!schema) return PLACEHOLDER;
  const models = parseModels(schema);
  const names = new Set(models.map((model) => model.name));
  const enums = parseEnums(schema);
  const enumNames = new Set(enums.map((definition) => definition.name));
  const enumRows = enums.map(
    (definition) =>
      `| \`${definition.name}\` | ${definition.values.map((value) => `\`${value}\``).join(', ')} |`,
  );
  return [
    '`PK` llave primaria · `FK` llave foránea (la columna **Referencia** dice a qué tabla y columna apunta) · `UK` única.',
    '',
    ...models.flatMap((model) => [modelTable(model, names, enumNames), '']),
    ...(enumRows.length
      ? ['#### Enums', '', '| Enum | Valores |', '| --- | --- |', ...enumRows]
      : []),
  ].join('\n');
}
