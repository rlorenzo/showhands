import type { PollView } from '#lib/types.js';
import {
	DEFAULT_EXPIRY,
	type ExpiryKey,
	isValidExpiry,
	OPTION_MAX,
	OPTIONS_MAX,
	OPTIONS_MIN,
	QUESTION_MAX,
	sanitizeOptions,
	sanitizeText
} from '#lib/validation.js';

export interface Handoff {
	question: string;
	options: string[];
	resultsVisibility: PollView['resultsVisibility'];
	expiry: ExpiryKey;
	/** Create the poll straight away instead of only filling in the form. */
	create: boolean;
}

/**
 * Read a poll another app has drafted from the URL fragment, for example
 * `#q=Best+speech?&o=Ana&o=Ben&results=after_close&expiry=1h&create=1`.
 *
 * It lives in the fragment, not the query string, because browsers never send
 * fragments to the server: options are often people's names, and those must
 * not land in access logs. Null when there is no usable poll. `create` is turned
 * off whenever the form would differ from what was sent beyond whitespace (too
 * many options, markup stripped, text cut to length, duplicate options, or an
 * unknown `results` or `expiry` value), so
 * nothing changes without being seen.
 */
export function parseHandoff(hash: string): Handoff | null {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	const question = sanitizeText(params.get('q'), QUESTION_MAX);
	const rawOptions = params.getAll('o');
	const options = sanitizeOptions(rawOptions);
	if (!question || options.length < OPTIONS_MIN) return null;

	// Sanitizing may only collapse whitespace: stripped markup (`Score < 10` ->
	// `Score 10`) or a cut to length changes meaning, so the creator must see it.
	const unchanged = (raw: string | null, max: number) =>
		sanitizeText(raw, max) === (raw ?? '').replace(/\s+/g, ' ').trim();
	const results = params.get('results');
	const expiry = params.get('expiry');
	return {
		question,
		options: options.slice(0, OPTIONS_MAX),
		resultsVisibility: results === 'after_close' ? 'after_close' : 'live',
		expiry: isValidExpiry(expiry) ? expiry : DEFAULT_EXPIRY,
		create:
			params.get('create') === '1' &&
			// An unknown setting falls back to the default, which may not be what was meant.
			(results === null || results === 'live' || results === 'after_close') &&
			(expiry === null || isValidExpiry(expiry)) &&
			options.length === rawOptions.length &&
			options.length <= OPTIONS_MAX &&
			new Set(options).size === options.length &&
			unchanged(params.get('q'), QUESTION_MAX) &&
			rawOptions.every((o) => unchanged(o, OPTION_MAX))
	};
}
