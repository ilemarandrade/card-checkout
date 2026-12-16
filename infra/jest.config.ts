import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'node',
  rootDir: '.',
  testRegex: '(lib|bin|scripts|test)/.*\\.spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }] },
  collectCoverageFrom: ['lib/**/*.ts', 'bin/**/*.ts', 'scripts/**/*.ts', '!scripts/**/*.cli.ts'],
  coverageThreshold: {
    global: { lines: 85, statements: 85, functions: 85, branches: 85 },
  },
};

export default config;
