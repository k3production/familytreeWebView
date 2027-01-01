import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ProjectedPersonSummary } from '#lib/types/people.js';

export const MAX_PHOTO_BYTES = 1_048_576;
export const MAX_PHOTO_DIMENSION = 4096;
export const MAX_PHOTO_PIXELS = 16_000_000;
export const ALLOWED_PHOTO_MIME_TYPES: ReadonlySet<string> = new Set([
	'image/jpeg',
	'image/png',
	'image/webp'
]);

const YEAR_ONLY_PATTERN = /^\d{4}$/;
const APPROXIMATE_YEAR_PATTERN = /^(\d{4})~$/;
const FULL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export function formatIsoToDmy(value: string): string {
	const match = FULL_DATE_PATTERN.exec(value.trim());
	if (!match) {
		return value;
	}
	return `${match[3]}/${match[2]}/${match[1]}`;
}

export function isApproximateYearDate(value: string): boolean {
	return APPROXIMATE_YEAR_PATTERN.test(value.trim());
}

export function formatFlexibleDateDisplay(value: string, aboutPrefix = 'About'): string {
	const trimmed = value.trim();
	if (!trimmed) return '';
	const approxMatch = APPROXIMATE_YEAR_PATTERN.exec(trimmed);
	if (approxMatch) {
		return `${aboutPrefix} ${approxMatch[1]}`;
	}
	if (FULL_DATE_PATTERN.test(trimmed)) {
		return formatIsoToDmy(trimmed);
	}
	return trimmed;
}

export function parseDmyToIso(raw: string): string | null {
	const match = DMY_DATE_PATTERN.exec(raw.trim());
	if (!match) {
		return null;
	}
	const day = match[1].padStart(2, '0');
	const month = match[2].padStart(2, '0');
	return `${match[3]}-${month}-${day}`;
}

export function getCurrentDate(): Date {
	return new Date();
}

export function createNumberSet(): Set<number> {
	return new Set<number>();
}

export function createNumberMap<T>(entries?: Iterable<readonly [number, T]>): Map<number, T> {
	return new Map<number, T>(entries);
}

export function getTodayIsoDate(now: Date = new Date()): string {
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function isFullIsoDate(value: string): boolean {
	return FULL_DATE_PATTERN.test(value.trim());
}

export function isYearOnlyDate(value: string): boolean {
	const trimmed = value.trim();
	return YEAR_ONLY_PATTERN.test(trimmed) || APPROXIMATE_YEAR_PATTERN.test(trimmed);
}

export function validateFlexibleDate(
	rawValue: string,
	now: Date = new Date()
): TranslationKey | null {
	const value = rawValue.trim();
	if (!value) {
		return null;
	}

	const todayIso = getTodayIsoDate(now);
	const currentYear = now.getFullYear();

	const approxMatch = APPROXIMATE_YEAR_PATTERN.exec(value);
	if (YEAR_ONLY_PATTERN.test(value) || approxMatch) {
		const year = Number(approxMatch ? approxMatch[1] : value);
		if (year < 1) {
			return 'people.add.error.invalidDateFormat';
		}
		if (year > currentYear) {
			return 'people.add.error.futureDate';
		}
		return null;
	}

	const match = FULL_DATE_PATTERN.exec(value);
	if (!match) {
		return 'people.add.error.invalidDateFormat';
	}

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const parsed = new Date(Date.UTC(year, month - 1, day));
	if (
		parsed.getUTCFullYear() !== year ||
		parsed.getUTCMonth() + 1 !== month ||
		parsed.getUTCDate() !== day
	) {
		return 'people.add.error.invalidDateFormat';
	}

	if (value > todayIso) {
		return 'people.add.error.futureDate';
	}

	return null;
}

export function isDateRangeInvalid(
	startRaw: string,
	endRaw: string,
	options: { blockYearMismatch?: boolean } = {}
): boolean {
	const start = startRaw.trim();
	const end = endRaw.trim();
	if (!start || !end) {
		return false;
	}

	if (isFullIsoDate(start) && isFullIsoDate(end)) {
		return end < start;
	}

	if (options.blockYearMismatch !== false) {
		const startYear = Number(start.slice(0, 4));
		const endYear = Number(end.slice(0, 4));
		if (Number.isFinite(startYear) && Number.isFinite(endYear)) {
			return endYear < startYear;
		}
	}

	return false;
}

export function validatePhotoFileBasics(file: File): TranslationKey | null {
	if (file.size <= 0) {
		return 'people.add.error.photoEmpty';
	}
	if (file.size > MAX_PHOTO_BYTES) {
		return 'people.add.error.photoTooLarge';
	}
	const mime = file.type.trim().toLowerCase();
	if (!ALLOWED_PHOTO_MIME_TYPES.has(mime)) {
		return 'people.add.error.photoInvalidType';
	}
	return null;
}

export function validatePhotoDimensions(width: number, height: number): TranslationKey | null {
	if (
		!Number.isFinite(width) ||
		!Number.isFinite(height) ||
		width <= 0 ||
		height <= 0 ||
		width > MAX_PHOTO_DIMENSION ||
		height > MAX_PHOTO_DIMENSION ||
		width * height > MAX_PHOTO_PIXELS
	) {
		return 'people.add.error.photoInvalidDimensions';
	}
	return null;
}

export function mergeAndDedupePersonResults(
	fullNameResults: ProjectedPersonSummary[],
	aliasResults: ProjectedPersonSummary[],
	excludedIds: ReadonlySet<number> = new Set()
): ProjectedPersonSummary[] {
	const seen = new Set<number>(excludedIds);
	const merged: ProjectedPersonSummary[] = [];

	for (const person of [...fullNameResults, ...aliasResults]) {
		if (!seen.has(person.id)) {
			seen.add(person.id);
			merged.push(person);
		}
	}

	return merged;
}

export function formatPersonDisambiguation(
	person: ProjectedPersonSummary,
	aboutPrefix?: string
): string {
	const parts: string[] = [];
	if (person.alias) {
		parts.push(`"${person.alias}"`);
	}
	if (person.dateOfBirth) {
		parts.push(
			isApproximateYearDate(person.dateOfBirth)
				? formatFlexibleDateDisplay(person.dateOfBirth, aboutPrefix ?? 'About')
				: person.dateOfBirth
		);
	}
	if (person.sex) {
		parts.push(person.sex);
	}
	return parts.join(' · ');
}
