import assert from 'node:assert/strict';
import { test } from 'node:test';

import { REQUIRED_SECTIONS, missingSections } from '../src/sections.mjs';

const full = REQUIRED_SECTIONS.map((title) => `## ${title}\n`).join('\n');

test('missingSections returns every required heading absent', () => {
  assert.deepEqual(missingSections('# Title\n'), REQUIRED_SECTIONS);
  assert.deepEqual(missingSections(full.replace('## Seguridad\n', '')), ['Seguridad']);
});

test('missingSections ignores emoji and case in headings', () => {
  const decorated = REQUIRED_SECTIONS.map((title) => `## 🧪 ${title.toUpperCase()}\n`).join('\n');
  assert.deepEqual(missingSections(decorated), []);
});

test('missingSections accepts a coming-soon section as present', () => {
  const soon = full.replace('## Swagger\n', '## 📚 Swagger\n\n🚧 Próximamente · Etapa S1\n');
  assert.deepEqual(missingSections(soon), []);
});

test('missingSections only counts level-2 headings', () => {
  assert.deepEqual(missingSections(`${full.replace('## Seguridad', '### Seguridad')}`), [
    'Seguridad',
  ]);
});

test('missingSections requires the "Cómo probar" section', () => {
  assert.deepEqual(missingSections(full.replace('## Cómo probar\n', '')), ['Cómo probar']);
});

test('missingSections requires the mapa, tecnologías and flujo de trabajo sections', () => {
  for (const title of ['Mapa de la rúbrica', 'Tecnologías', 'Flujo de trabajo']) {
    assert.deepEqual(missingSections(full.replace(`## ${title}\n`, '')), [title]);
  }
});
