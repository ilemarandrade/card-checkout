import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'node',
  rootDir: '.',
  testRegex: '(src|test/http|test/fakes)/.*\\.spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }] },
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/cli/**', '!src/**/*.module.ts'],
  coverageReporters: ['text', 'json-summary'],
  coverageThreshold: {
    global: { lines: 85, statements: 85, functions: 85, branches: 85 },
  },
};

export default config;
