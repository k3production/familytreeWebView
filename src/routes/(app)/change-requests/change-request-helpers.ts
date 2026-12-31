import type { ChangeRequestStatus, ChangeRequestType } from '#lib/types/api.js';

export const CHANGE_REQUEST_STATUSES: readonly ChangeRequestStatus[] = [
	'PENDING',
	'APPROVED',
	'REJECTED',
	'CANCELLED'
] as const;

export const CHANGE_REQUEST_TYPES: readonly ChangeRequestType[] = [
	'PERSON_UPDATE',
	'PERSON_DELETE',
	'PARENT_CHILD_CREATE',
	'PARENT_CHILD_DELETE',
	'PARTNERSHIP_CREATE',
	'PARTNERSHIP_UPDATE',
	'PARTNERSHIP_DELETE',
	'PHOTO_UPLOAD',
	'PHOTO_SET_PRIMARY',
	'PHOTO_DELETE'
] as const;

export const MAX_REVIEW_COMMENT_LENGTH = 1000;

export interface PayloadDisplayEntry {
	key: string;
	value: string;
}

const DISPLAYABLE_PAYLOAD_KEYS: readonly string[] = [
	'fullName',
	'alias',
	'sex',
	'dateOfBirth',
	'dateOfDeath',
	'placeOfBirth',
	'address',
	'piiVisibility',
	'status',
	'startDate',
	'endDate',
	'caption',
	'primary'
];

export function isChangeRequestStatus(value: string): value is ChangeRequestStatus {
	return (CHANGE_REQUEST_STATUSES as readonly string[]).includes(value);
}

export function isChangeRequestType(value: string): value is ChangeRequestType {
	return (CHANGE_REQUEST_TYPES as readonly string[]).includes(value);
}

/**
 * Extracts a safe, human-readable list of proposed field values from a change-request
 * JSON payload without exposing internal IDs or raw objects.
 */
export function extractPayloadEntries(
	payload: Record<string, unknown> | null | undefined
): PayloadDisplayEntry[] {
	if (!payload || typeof payload !== 'object') {
		return [];
	}

	const entries: PayloadDisplayEntry[] = [];
	const seen = new Set<string>();

	for (const key of DISPLAYABLE_PAYLOAD_KEYS) {
		if (key in payload) {
			seen.add(key);
			const formatted = formatPayloadValue(payload[key]);
			if (formatted !== null) {
				entries.push({ key, value: formatted });
			}
		}
	}

	for (const [key, rawValue] of Object.entries(payload)) {
		if (seen.has(key) || key.endsWith('Id') || key === 'id') {
			continue;
		}
		const formatted = formatPayloadValue(rawValue);
		if (formatted !== null) {
			entries.push({ key, value: formatted });
		}
	}

	return entries;
}

function formatPayloadValue(value: unknown): string | null {
	if (value === null || value === undefined) return null;
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : null;
	}
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}
	return null;
}
