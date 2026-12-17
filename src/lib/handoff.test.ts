import { describe, expect, it } from 'vite-plus/test';
import { parseHandoff } from './handoff';
import { DEFAULT_EXPIRY, OPTION_MAX, OPTIONS_MAX, QUESTION_MAX } from './validation';

const names = (n: number) => Array.from({ length: n }, (_, i) => `&o=P${i}`).join('');

describe('parseHandoff', () => {
	it('reads a full handoff', () => {
		expect(
			parseHandoff('#q=Best%3F&o=Ana+%26+Co&o=Ben&results=after_close&expiry=1h&create=1')
		).toEqual({
			question: 'Best?',
			options: ['Ana & Co', 'Ben'],
			resultsVisibility: 'after_close',
			expiry: '1h',
			create: true
		});
	});

	it('falls back to the normal defaults and does not create unasked', () => {
		expect(parseHandoff('#q=Best&o=A&o=B&results=nope&expiry=9y')).toMatchObject({
			resultsVisibility: 'live',
			expiry: DEFAULT_EXPIRY,
			create: false
		});
	});

	it('leaves the form for review when a supplied setting is unknown', () => {
		expect(parseHandoff('#q=Best&o=A&o=B&results=after-close&create=1')?.create).toBe(false);
		expect(parseHandoff('#q=Best&o=A&o=B&expiry=1hr&create=1')?.create).toBe(false);
		expect(parseHandoff('#q=Best&o=A&o=B&results=live&expiry=7d&create=1')?.create).toBe(true);
	});

	it('is null without a question and two usable options', () => {
		for (const hash of ['', '#', '#about', '#q=Best&o=A', '#o=A&o=B', '#q=Best&o=A&o=+&o=<b>']) {
			expect(parseHandoff(hash)).toBeNull();
		}
	});

	it('creates a full ballot, but leaves an overfull one for the creator to check', () => {
		expect(parseHandoff(`#q=Best&create=1${names(OPTIONS_MAX)}`)?.create).toBe(true);
		const over = parseHandoff(`#q=Best&create=1${names(OPTIONS_MAX + 1)}`);
		expect(over?.options).toHaveLength(OPTIONS_MAX);
		expect(over?.create).toBe(false);
		const dropped = parseHandoff(`#q=Best&create=1&o=A&o=B&o=<b>`);
		expect(dropped?.options).toEqual(['A', 'B']);
		expect(dropped?.create).toBe(false);
		expect(parseHandoff(`#q=Best&create=1${names(OPTIONS_MAX)}&o=`)?.create).toBe(false);
	});

	it('ignores inherited property names as expiry', () => {
		expect(parseHandoff('#q=Best&o=A&o=B&expiry=constructor')?.expiry).toBe(DEFAULT_EXPIRY);
	});

	it('leaves the form for review when text is cut or options collide', () => {
		const long = 'x'.repeat(OPTION_MAX);
		expect(parseHandoff(`#q=Best&create=1&o=${long}a&o=${long}b`)?.create).toBe(false);
		expect(parseHandoff(`#q=Best&create=1&o=Ana&o=Ana`)?.create).toBe(false);
		expect(parseHandoff(`#q=${'q'.repeat(QUESTION_MAX + 1)}&create=1&o=A&o=B`)?.create).toBe(false);
	});

	it('leaves the form for review when sanitizing changes more than whitespace', () => {
		const changed = parseHandoff('#q=Score&create=1&o=Score+%3C+10&o=Score+10+or+higher');
		expect(changed?.options).toEqual(['Score 10', 'Score 10 or higher']);
		expect(changed?.create).toBe(false);
		expect(parseHandoff('#q=Best%3F&create=1&o=+A++a&o=%3Cb%3EB%3C/b%3E')?.create).toBe(false);
		expect(parseHandoff('#q=+Best%3F+&create=1&o=+Ana++Co&o=Ben%0A')?.create).toBe(true);
	});
});
