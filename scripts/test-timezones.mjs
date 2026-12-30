// Runs the full test suite in UTC, then the tests that can depend on the local time zone in several others (cross-platform replacement for
// `TZ=... jest`). The `date` module works in local time, so DST-heavy zones catch calendar-arithmetic bugs.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';

const TIME_ZONES = ['America/New_York', 'Australia/Lord_Howe', 'Asia/Kolkata', 'Pacific/Apia', 'America/Havana'];
/** What reads the local time zone: Date getters and setters, dates built from parts, local formatting, and `TZ` itself. */
const LOCAL_TIME =
	/\.[gs]et(?:FullYear|Month|Date|Day|Hours|Minutes|Seconds|Milliseconds|TimezoneOffset)\(|\.to(?:Locale)?(?:Date|Time)String\(|DateTimeFormat|Date\.parse\(|new Date\([^()]*,|\bString\((?:\w*D|d)ate\)|env\.TZ\b/;
// Jest's `exports` map hides its bin file, so resolve it through package.json.
const jestPackage = createRequire(import.meta.url).resolve('jest/package.json');
const jestBin = JSON.parse(readFileSync(jestPackage, 'utf8')).bin;
const jest = join(dirname(jestPackage), typeof jestBin === 'string' ? jestBin : jestBin.jest);
const extraArgs = process.argv.slice(2);

/**
 * Runs Jest in a time zone.
 * @param {string} timeZone - IANA time zone
 * @param {string[]} args - Jest arguments
 * @param {boolean} isBuffered - Print the output when it ends, so that parallel runs don't mix theirs
 * @returns {Promise<boolean>} Whether the tests passed
 */
function test(timeZone, args, isBuffered) {
	return new Promise(function (resolve) {
		const child = spawn(process.execPath, [jest, '--silent', ...args], {
			stdio: isBuffered ? ['ignore', 'pipe', 'pipe'] : 'inherit',
			env: { ...process.env, TZ: timeZone }
		});
		const output = [];

		for (const stream of [child.stdout, child.stderr]) {
			stream?.on('data', function (chunk) {
				output.push(chunk);
			});
		}

		child.on('close', function (code) {
			if (isBuffered) console.log(`\n▶ TZ=${timeZone}\n${Buffer.concat(output)}`);
			if (code !== 0) console.error(`\nTests failed with TZ=${timeZone}.`);
			resolve(code === 0);
		});
	});
}

console.log('\n▶ TZ=UTC');
// The run of the full suite also enforces the coverage thresholds from jest.config.cjs (a filtered run can't meet them).
if (!(await test('UTC', extraArgs.length === 0 ? ['--coverage', '--coverageReporters=text-summary'] : extraArgs, false))) process.exit(1);

// The tests of the modules that read local time, in their code or in their tests, and those of the package as a whole.
const localTime = new Set(
	readdirSync('src', { recursive: true })
		.map(function (file) {
			return `src/${file.replaceAll('\\', '/')}`;
		})
		.filter(function (file) {
			return file.endsWith('.ts') && LOCAL_TIME.test(readFileSync(file, 'utf8'));
		})
		.map(function (file) {
			return file.split('/').length > 2 ? `${file.split('/').slice(0, 2).join('/')}/` : file;
		})
);
const args = extraArgs.length === 0 ? [...localTime, 'src/index.spec.ts'] : extraArgs;
const workers = Math.max(1, Math.floor(availableParallelism() / TIME_ZONES.length));
const results = await Promise.all(
	TIME_ZONES.map(function (timeZone) {
		return test(timeZone, [`--maxWorkers=${workers}`, ...args], true);
	})
);

if (results.includes(false)) process.exit(1);
