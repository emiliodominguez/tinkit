/** @type {import('jest').Config} */
module.exports = {
	testEnvironment: 'node',
	roots: ['<rootDir>/src'],
	testMatch: ['**/*.spec.ts'],
	transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }] },
	moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
	// Tests run inside a VM, where each read of a global goes through a slow lookup: loops over millions of numbers took 100 times as long as
	// in Node. These are passed to every module as arguments instead.
	sandboxInjectedGlobals: ['Array', 'BigInt', 'JSON', 'Map', 'Math', 'Number', 'Object', 'Reflect', 'RegExp', 'Set', 'String', 'Symbol'],
	setupFilesAfterEnv: ['<rootDir>/jest.setup.cjs'],
	clearMocks: true,
	restoreMocks: true,
	collectCoverageFrom: ['src/**/*.ts', '!src/**/*.spec.ts', '!src/**/types.ts'],
	coverageDirectory: 'coverage',
	coverageReporters: ['text', 'lcov'],
	coverageThreshold: {
		global: {
			branches: 100,
			functions: 100,
			lines: 100,
			statements: 100
		}
	}
};
