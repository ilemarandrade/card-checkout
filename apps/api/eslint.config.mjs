import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import globals from 'globals';

import { baseConfig } from '../../eslint.config.mjs';

const basePath = fileURLToPath(new URL('.', import.meta.url));

// Every folder of src/ with hexagonal layers: the features plus `shared` (the cli/ tooling has none).
const modules = readdirSync(fileURLToPath(new URL('./src/', import.meta.url)), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory() && entry.name !== 'cli')
  .map((entry) => entry.name);
const features = modules.filter((name) => name !== 'shared');

const layers = (names, ...kinds) =>
  names.flatMap((name) => kinds.map((kind) => `./src/${name}/${kind}`));

// Explicit paths on purpose: glob zones are matched with minimatch and break on Windows separators.
const zones = [
  ...modules.flatMap((name) => [
    {
      target: `./src/${name}/domain`,
      from: layers(modules, 'application', 'infrastructure', 'interfaces'),
      message: 'domain no importa de application, infrastructure ni interfaces.',
    },
    {
      target: `./src/${name}/application`,
      from: layers(modules, 'infrastructure', 'interfaces'),
      message: 'application no importa de infrastructure ni interfaces.',
    },
  ]),
  ...features.flatMap((feature) => {
    const others = features.filter((other) => other !== feature);
    return [
      {
        target: `./src/${feature}`,
        from: layers(others, 'application', 'infrastructure', 'interfaces'),
        message: `${feature} solo usa de otra funcionalidad su domain/ o un puerto exportado, nunca su application/, infrastructure/ ni interfaces/.`,
      },
      {
        target: './src/shared',
        from: [`./src/${feature}`],
        message: 'shared no importa de ninguna funcionalidad.',
      },
    ];
  }),
].filter((zone) => zone.from.length > 0);

export default [
  ...baseConfig,
  {
    files: ['**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
    settings: {
      'import/resolver': {
        typescript: { project: new URL('./tsconfig.json', import.meta.url).pathname },
      },
    },
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          basePath,
          zones,
        },
      ],
    },
  },
  {
    files: ['src/*/domain/**/*.ts', 'src/*/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@nestjs/*'], message: 'domain y application no importan @nestjs/*.' },
            { group: ['@prisma/*'], message: 'domain y application no importan @prisma/*.' },
          ],
        },
      ],
    },
  },
  {
    files: ['jest.config.ts'],
    rules: { 'import/no-unresolved': 'off' },
  },
];
