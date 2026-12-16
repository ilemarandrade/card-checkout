import { baseConfig } from '../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.ts'],
    settings: {
      'import/resolver': {
        typescript: { project: new URL('./tsconfig.json', import.meta.url).pathname },
      },
    },
  },
  { files: ['jest.config.ts'], rules: { 'import/no-unresolved': 'off' } },
];
