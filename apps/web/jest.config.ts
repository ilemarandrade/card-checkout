import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'jsdom',
  transform: { '^.+\\.[jt]sx?$': 'babel-jest' },
  moduleNameMapper: {
    '^@/shared/lib/env$': '<rootDir>/test/env-stub.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^axios$': 'axios/dist/node/axios.cjs',
    '\\.css$': '<rootDir>/test/stub.cjs',
    '\\.(png|jpe?g|gif|svg|webp|woff2?)$': '<rootDir>/test/stub.cjs',
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'functions/**/*.ts',
    '!src/main.tsx',
    '!src/**/*.stories.tsx',
    '!src/**/index.ts',
    '!src/shared/lib/env/env.ts',
    '!src/**/*.d.ts',
    '!functions/**/*.spec.ts',
    '!functions/**/*.d.ts',
  ],
  coverageReporters: ['text', 'json-summary'],
  coverageThreshold: {
    global: { lines: 85, statements: 85, functions: 85, branches: 85 },
  },
};

export default config;
