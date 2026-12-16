import globals from 'globals';

import { baseConfig } from '../../eslint.config.mjs';

const basePath = new URL('.', import.meta.url).pathname;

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
          zones: [
            {
              target: './src/domain',
              from: ['./src/application', './src/infrastructure', './src/interfaces'],
              message: 'domain no importa de application, infrastructure ni interfaces.',
            },
            {
              target: './src/application',
              from: ['./src/infrastructure', './src/interfaces'],
              message: 'application no importa de infrastructure ni interfaces.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/domain/**/*.ts', 'src/application/**/*.ts'],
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
