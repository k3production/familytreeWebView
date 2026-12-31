import { describe, expect, it } from 'vitest';
import {
	extractPayloadEntries,
	isChangeRequestStatus,
	isChangeRequestType
} from '../change-request-helpers.js';

describe('change-request-helpers', () => {
	it('extracts human-readable payload fields in priority order and omits internal IDs', () => {
		const entries = extractPayloadEntries({
			id: 99,
			personAId: 1,
			fullName: 'Budi Santoso',
			dateOfBirth: '1980-05-10',
			alias: '  ',
			address: null,
			customNote: 'Updated spelling'
		});

		expect(entries).toEqual([
			{ key: 'fullName', value: 'Budi Santoso' },
			{ key: 'dateOfBirth', value: '1980-05-10' },
			{ key: 'customNote', value: 'Updated spelling' }
		]);
	});

	it('validates status and type enums', () => {
		expect(isChangeRequestStatus('PENDING')).toBe(true);
		expect(isChangeRequestStatus('UNKNOWN')).toBe(false);
		expect(isChangeRequestType('PERSON_UPDATE')).toBe(true);
		expect(isChangeRequestType('INVALID')).toBe(false);
	});
});
