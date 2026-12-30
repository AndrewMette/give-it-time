/** @type {import('jest').Config} */
export default {
  testEnvironment: '<rootDir>/src/test/jsdomEnvironment.cjs',
  roots: ['<rootDir>/src'],
  setupFiles: ['fake-indexeddb/auto'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setupTests.ts'],
  transform: {
    '^.+\\.(t|j)sx?$|\\.mjs$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', tsx: true },
          transform: {
            react: { runtime: 'automatic' },
            // react-router references Vite's import.meta.hot, which can't exist in CommonJS.
            optimizer: { globals: { vars: { 'import.meta.hot': 'undefined' } } },
          },
        },
      },
    ],
  },
  // react-router and its dependencies ship ESM only, so let swc compile it to CommonJS for Jest.
  transformIgnorePatterns: ['/node_modules/(?!(react-router|@remix-run|cookie-es)/)'],
  moduleNameMapper: {
    '^virtual:pwa-register/react$': '<rootDir>/src/test/pwaRegisterMock.ts',
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '\\.(svg|png|jpg|jpeg|gif|webp|woff2?)$': '<rootDir>/src/test/fileMock.ts',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/test/**', '!src/**/*.d.ts'],
}
