import { randomInt } from 'node:crypto';

const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*-_+=?';
const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

export const DEFAULT_GENERATED_PASSWORD_LENGTH = 16;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Generates a cryptographically secure random temporary password using `node:crypto`
 * with at least one character from uppercase, lowercase, digit, and symbol sets.
 */
export function generateTemporaryPassword(length = DEFAULT_GENERATED_PASSWORD_LENGTH): string {
	const safeLength = Math.min(
		Math.max(Math.floor(length), MIN_PASSWORD_LENGTH),
		MAX_PASSWORD_LENGTH
	);

	const chars: string[] = [
		UPPERCASE[randomInt(UPPERCASE.length)],
		LOWERCASE[randomInt(LOWERCASE.length)],
		DIGITS[randomInt(DIGITS.length)],
		SYMBOLS[randomInt(SYMBOLS.length)]
	];

	while (chars.length < safeLength) {
		chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
	}

	// Fisher-Yates shuffle using CSPRNG
	for (let i = chars.length - 1; i > 0; i -= 1) {
		const j = randomInt(i + 1);
		const tmp = chars[i];
		chars[i] = chars[j];
		chars[j] = tmp;
	}

	return chars.join('');
}
