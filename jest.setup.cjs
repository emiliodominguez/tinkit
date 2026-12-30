// Jest's `expect(value)` builds every matcher and captures a stack trace on each call, even when the assertion passes: in the
// model-based tests, which make millions of them, that took three quarters of the time. This settles a passing `toBe` or `toEqual`
// directly, with the comparison Jest itself uses, and leaves everything else, every failure included, to the real `expect`.
const { equals, iterableEquality } = require(require.resolve('@jest/expect-utils', { paths: [require.resolve('jest')] }));

const real = globalThis.expect;
const EQUALITY = [iterableEquality];

/**
 * Counts an assertion settled here, for `expect.assertions` and `expect.hasAssertions`.
 */
function count() {
	const state = real.getState();
	state.assertionCalls++;
	state.numPassingAsserts++;
}

/**
 * Calls a matcher of the real `expect`. A failure points at the test, not at this file.
 * @param {Assertion} assertion - Assertion
 * @param {string} matcher - Name of the matcher
 * @param {unknown[]} args - Its arguments
 */
function delegate(assertion, matcher, args) {
	try {
		real(assertion.actual)[matcher](...args);
	} catch (error) {
		Error.captureStackTrace(error, assertion[matcher]);
		throw error;
	}
}

/** What `expect(value)` returns: the matchers of the real one, built only when they are needed. */
class Assertion {
	/**
	 * @param {unknown} actual - Value under test
	 */
	constructor(actual) {
		this.actual = actual;
	}

	/**
	 * @param {...unknown} expected - Expected value
	 */
	toBe(...expected) {
		if (expected.length === 1 && Object.is(this.actual, expected[0])) count();
		else delegate(this, 'toBe', expected);
	}

	/**
	 * @param {...unknown} expected - Expected value
	 */
	toEqual(...expected) {
		if (expected.length === 1 && equals(this.actual, expected[0], EQUALITY)) count();
		else delegate(this, 'toEqual', expected);
	}
}

for (const matcher of Object.keys(real(undefined))) {
	if (matcher === 'toBe' || matcher === 'toEqual') continue;
	Object.defineProperty(Assertion.prototype, matcher, {
		get() {
			return real(this.actual)[matcher];
		}
	});
}

// The static members (`expect.any`, `expect.objectContaining`...) are inherited.
globalThis.expect = Object.setPrototypeOf(function expect(actual) {
	return new Assertion(actual);
}, real);
