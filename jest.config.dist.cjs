/** @type {import('jest').Config} */
module.exports = {
  verbose: true,
  bail: false,
  clearMocks: true,
  roots: ['<rootDir>/.jest-dist/test'],
  testMatch: ['**/?(*.)+(spec|test).js?(x)'],
  moduleFileExtensions: ['js', 'jsx', 'json', 'node'],
  setupFilesAfterEnv: ['<rootDir>/.jest-dist/jest.setup.js'],
  moduleNameMapper: {
    '^@prisma/client$': '<rootDir>/.jest-dist/test/mocks/prisma-client.mock.js',
    '^src/(.*)$': '<rootDir>/.jest-dist/src/$1',
  },
  testEnvironment: 'node',
  collectCoverage: false,
  coverageDirectory: 'coverage',
};
