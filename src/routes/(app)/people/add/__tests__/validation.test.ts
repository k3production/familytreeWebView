import { describe, expect, it } from 'vitest';
import {
	formatFlexibleDateDisplay,
	formatIsoToDmy,
	formatPersonDisambiguation,
	isApproximateYearDate,
	isDateRangeInvalid,
	mergeAndDedupePersonResults,
	parseDmyToIso,
	validateFlexibleDate,
	validatePhotoDimensions,
	validatePhotoFileBasics
} from '../validation.js';

describe('validation helpers', () => {
	const fixedNow = new Date(2026, 11, 29); // 2026-12-29

	it('validates yyyy-MM-dd and yyyy dates and rejects future or impossible dates', () => {
		expect(validateFlexibleDate('', fixedNow)).toBeNull();
		expect(validateFlexibleDate('1985-04-12', fixedNow)).toBeNull();
		expect(validateFlexibleDate('1985', fixedNow)).toBeNull();
		expect(validateFlexibleDate('1985~', fixedNow)).toBeNull();
		expect(validateFlexibleDate('2026-12-29', fixedNow)).toBeNull();
		expect(validateFlexibleDate('2026', fixedNow)).toBeNull();
		expect(validateFlexibleDate('2026~', fixedNow)).toBeNull();

		expect(validateFlexibleDate('2027-01-01', fixedNow)).toBe('people.add.error.futureDate');
		expect(validateFlexibleDate('2027', fixedNow)).toBe('people.add.error.futureDate');
		expect(validateFlexibleDate('2027~', fixedNow)).toBe('people.add.error.futureDate');
		expect(validateFlexibleDate('~1985', fixedNow)).toBe('people.add.error.invalidDateFormat');
		expect(isApproximateYearDate('1990~')).toBe(true);
		expect(isApproximateYearDate('1990')).toBe(false);
		expect(formatFlexibleDateDisplay('1990~', 'About')).toBe('About 1990');
		expect(formatFlexibleDateDisplay('1990~', 'Sekitar')).toBe('Sekitar 1990');
		expect(formatFlexibleDateDisplay('1985-12-29', 'About')).toBe('29/12/1985');
		expect(validateFlexibleDate('2024-02-30', fixedNow)).toBe('people.add.error.invalidDateFormat');
		expect(validateFlexibleDate('1985-13-01', fixedNow)).toBe('people.add.error.invalidDateFormat');
		expect(validateFlexibleDate('85', fixedNow)).toBe('people.add.error.invalidDateFormat');
	});

	it('converts between ISO yyyy-MM-dd and display dd/mm/yyyy formats (including 1-digit day/month)', () => {
		expect(formatIsoToDmy('1985-12-29')).toBe('29/12/1985');
		expect(formatIsoToDmy('1985')).toBe('1985');
		expect(parseDmyToIso('29/12/1985')).toBe('1985-12-29');
		expect(parseDmyToIso('6/10/1975')).toBe('1975-10-06');
		expect(parseDmyToIso('06/5/1975')).toBe('1975-05-06');
		expect(parseDmyToIso('6/5/1975')).toBe('1975-05-06');
		expect(parseDmyToIso('29-12-1985')).toBeNull();
		expect(validateFlexibleDate(parseDmyToIso('6/10/1975')!, fixedNow)).toBeNull();
		expect(validateFlexibleDate(parseDmyToIso('0/10/1975')!, fixedNow)).toBe(
			'people.add.error.invalidDateFormat'
		);
		expect(validateFlexibleDate(parseDmyToIso('31/2/1975')!, fixedNow)).toBe(
			'people.add.error.invalidDateFormat'
		);
	});

	it('detects invalid date ranges for birth/death and partnership start/end', () => {
		expect(isDateRangeInvalid('1980-05-01', '1980-04-30')).toBe(true);
		expect(isDateRangeInvalid('1980-05-01', '1980-05-01')).toBe(false);
		expect(isDateRangeInvalid('1980', '1979')).toBe(true);
		expect(isDateRangeInvalid('1980~', '1979~')).toBe(true);
		expect(isDateRangeInvalid('1980~', '1980')).toBe(false);
		expect(isDateRangeInvalid('1980', '1980-01-01')).toBe(false);
		expect(isDateRangeInvalid('', '1980-01-01')).toBe(false);
	});

	it('validates photo file type, size, and dimensions', () => {
		const validFile = new File([new Uint8Array(1024)], 'photo.jpg', { type: 'image/jpeg' });
		expect(validatePhotoFileBasics(validFile)).toBeNull();

		const emptyFile = new File([], 'empty.png', { type: 'image/png' });
		expect(validatePhotoFileBasics(emptyFile)).toBe('people.add.error.photoEmpty');

		const hugeFile = new File([new Uint8Array(1_048_577)], 'big.webp', { type: 'image/webp' });
		expect(validatePhotoFileBasics(hugeFile)).toBe('people.add.error.photoTooLarge');

		const gifFile = new File([new Uint8Array(512)], 'anim.gif', { type: 'image/gif' });
		expect(validatePhotoFileBasics(gifFile)).toBe('people.add.error.photoInvalidType');

		expect(validatePhotoDimensions(800, 600)).toBeNull();
		expect(validatePhotoDimensions(4000, 4000)).toBeNull(); // 16MP exact
		expect(validatePhotoDimensions(4096, 4096)).toBe('people.add.error.photoInvalidDimensions'); // > 16MP
		expect(validatePhotoDimensions(4097, 100)).toBe('people.add.error.photoInvalidDimensions');
		expect(validatePhotoDimensions(0, 100)).toBe('people.add.error.photoInvalidDimensions');
	});

	it('merges and dedupes search results with fullName first and excludes selected IDs', () => {
		const fullNameHits = [
			{
				id: 1,
				fullName: 'Budi Santoso',
				dateOfBirth: '1970',
				sex: 'M' as const,
				alias: 'Pak Budi'
			},
			{ id: 2, fullName: 'Budi Hartono', dateOfBirth: null, sex: 'M' as const, alias: null }
		];
		const aliasHits = [
			{ id: 2, fullName: 'Budi Hartono', dateOfBirth: null, sex: 'M' as const, alias: null },
			{
				id: 3,
				fullName: 'Siti Aminah',
				dateOfBirth: '1975-03-04',
				sex: 'F' as const,
				alias: 'Budi'
			}
		];

		const merged = mergeAndDedupePersonResults(fullNameHits, aliasHits, new Set([1]));
		expect(merged.map((p) => p.id)).toEqual([2, 3]);
		expect(formatPersonDisambiguation(aliasHits[1])).toBe('"Budi" · 1975-03-04 · F');
	});
});
