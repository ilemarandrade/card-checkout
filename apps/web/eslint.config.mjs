import { fileURLToPath } from 'node:url';

import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

import { baseConfig } from '../../eslint.config.mjs';

const domains = ['catalog', 'checkout', 'transaction'];

export default [
  ...baseConfig,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    settings: {
      'import/resolver': {
        typescript: { project: fileURLToPath(new URL('./tsconfig.json', import.meta.url)) },
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'import/no-restricted-paths': [
        'error',
        {
          basePath: fileURLToPath(new URL('.', import.meta.url)),
          zones: [
            // shared/ no importa dominios
            ...domains.map((d) => ({
              target: './src/shared',
              from: `./src/${d}`,
              message: 'src/shared no puede importar de un dominio.',
            })),
            // un dominio importa de otro solo por su index.ts
            ...domains.flatMap((target) =>
              domains
                .filter((from) => from !== target)
                .map((from) => ({
                  target: `./src/${target}`,
                  from: `./src/${from}`,
                  except: ['./index.ts'],
                  message: `Un dominio importa de otro solo por su index.ts (${from}).`,
                })),
            ),
          ],
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/([A-Z][A-Za-z0-9]*)/\\1(\\.tsx?)?$',
              message: 'Importa la carpeta del componente, no su archivo interno.',
            },
          ],
        },
      ],
    },
  },
  {
    // dentro de su propia carpeta, el barrel y los specs sÃ­ usan el archivo interno
    files: ['**/*/index.ts', '**/*.spec.tsx', '**/*.stories.tsx'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // estilos: solo clases del tema; sin valores arbitrarios ni style en línea
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/shared/design-system/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/\\b[\\w:-]+-\\[[^\\]]+\\]/]',
          message: 'Sin valores arbitrarios de Tailwind (`[...]`); usa los tokens del tema.',
        },
        {
          selector: 'TemplateElement[value.raw=/\\b[\\w:-]+-\\[[^\\]]+\\]/]',
          message: 'Sin valores arbitrarios de Tailwind (`[...]`); usa los tokens del tema.',
        },
        {
          selector: "JSXAttribute[name.name='style']",
          message: 'Sin `style` en línea; usa clases del tema.',
        },
      ],
    },
  },
  {
    files: ['jest.config.ts', 'vite.config.ts', 'test/**'],
    rules: { 'import/no-unresolved': 'off' },
  },
];
