import { describe, expect, it } from 'vitest';
import {
	DEFAULT_GENERATED_PASSWORD_LENGTH,
	generateTemporaryPassword,
	MAX_PASSWORD_LENGTH,
	MIN_PASSWORD_LENGTH
} from '../password-generator.js';

describe('generateTemporaryPassword', () => {
	it('generates a password of default length containing all 4 character classes', () => {
		const password = generateTemporaryPassword();

		expect(password).toHaveLength(DEFAULT_GENERATED_PASSWORD_LENGTH);
		expect(password).toMatch(/[A-Z]/);
		expect(password).toMatch(/[a-z]/);
		expect(password).toMatch(/[0-9]/);
		expect(password).toMatch(/[!@#$%&*\-_+=?]/);
	});

	it('clamps requested lengths to the backend 8..128 bounds', () => {
		expect(generateTemporaryPassword(4)).toHaveLength(MIN_PASSWORD_LENGTH);
		expect(generateTemporaryPassword(256)).toHaveLength(MAX_PASSWORD_LENGTH);
	});

	it('produces distinct passwords across calls', () => {
		const samples = new Set(Array.from({ length: 10 }, () => generateTemporaryPassword()));
		expect(samples.size).toBe(10);
	});
});
