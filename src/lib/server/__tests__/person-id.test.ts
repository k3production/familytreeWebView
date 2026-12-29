import { describe, expect, it } from 'vitest';
import {
	decodePersonId,
	encodePersonId,
	PERSON_TOKEN_LENGTH,
	PERSON_TOKEN_PATTERN
} from '../person-id.js';

describe('person-id obfuscation', () => {
	it('round-trips positive integer IDs into fixed-length URL-safe tokens', () => {
		const token = encodePersonId(42, 7);
		expect(token).toHaveLength(PERSON_TOKEN_LENGTH);
		expect(PERSON_TOKEN_PATTERN.test(token)).toBe(true);
		expect(token).not.toContain('42');
		expect(decodePersonId(token, 7)).toBe(42);
	});

	it('produces deterministic tokens for the same person and family', () => {
		const first = encodePersonId(123456, 9);
		const second = encodePersonId(123456, 9);
		expect(first).toBe(second);
	});

	it('produces distinct tokens for different person IDs and different families', () => {
		const a = encodePersonId(1, 10);
		const b = encodePersonId(2, 10);
		const otherFamily = encodePersonId(1, 11);
		expect(a).not.toBe(b);
		expect(a).not.toBe(otherFamily);
	});

	it('rejects raw numeric IDs and malformed strings', () => {
		expect(decodePersonId('42', 7)).toBeNull();
		expect(decodePersonId('1', 7)).toBeNull();
		expect(decodePersonId('', 7)).toBeNull();
		expect(decodePersonId(undefined, 7)).toBeNull();
		expect(decodePersonId('not-a-valid-token', 7)).toBeNull();
		expect(decodePersonId('a'.repeat(PERSON_TOKEN_LENGTH), 7)).toBeNull();
	});

	it('rejects tampered tokens', () => {
		const token = encodePersonId(42, 7);
		const lastChar = token.at(-1);
		const flippedChar = lastChar === 'A' ? 'B' : 'A';
		const tampered = token.slice(0, -1) + flippedChar;
		expect(decodePersonId(tampered, 7)).toBeNull();
	});

	it('rejects tokens issued for a different family scope', () => {
		const familyOneToken = encodePersonId(42, 1);
		expect(decodePersonId(familyOneToken, 2)).toBeNull();
		expect(decodePersonId(familyOneToken, null)).toBeNull();
		expect(decodePersonId(familyOneToken, 1)).toBe(42);
	});

	it('supports null family scope consistently', () => {
		const token = encodePersonId(99, null);
		expect(decodePersonId(token, null)).toBe(99);
		expect(decodePersonId(token, undefined)).toBe(99);
		expect(decodePersonId(token, 1)).toBeNull();
	});

	it('rejects tokens signed with a different secret', () => {
		const token = encodePersonId(42, 7, 'secret-alpha-key');
		expect(decodePersonId(token, 7, 'secret-beta-key')).toBeNull();
		expect(decodePersonId(token, 7, 'secret-alpha-key')).toBe(42);
	});

	it('throws on non-positive or non-integer person IDs', () => {
		expect(() => encodePersonId(0, 1)).toThrow(RangeError);
		expect(() => encodePersonId(-5, 1)).toThrow(RangeError);
		expect(() => encodePersonId(1.5, 1)).toThrow(RangeError);
	});
});
