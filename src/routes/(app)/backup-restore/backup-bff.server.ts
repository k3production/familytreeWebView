import { json } from '@sveltejs/kit';
import type {
	BackupInspectResponse,
	BackupJobResponse,
	BackupRestoreResponse,
	SessionUser
} from '#lib/types/api.js';
import type { BffErrorPayload } from '#lib/types/people.js';
import {
	hasZipMagicBytes,
	isValidZipFilename,
	normalizeBackupCounts,
	type ProjectedBackupInspect,
	type ProjectedBackupJob,
	type ProjectedBackupRestoreResult
} from './backup-helpers.js';

export function isBackupAdmin(user: SessionUser): boolean {
	return user.globalAdmin || user.role === 'ADMIN' || user.role === 'FAMILY_ADMIN';
}

export function isSystemBackupAdmin(user: SessionUser): boolean {
	return user.globalAdmin || user.role === 'ADMIN';
}

export function requireBackupAdminBff(user: SessionUser): Response | null {
	if (!isBackupAdmin(user)) {
		const payload: BffErrorPayload = {
			code: 'FORBIDDEN',
			message: 'Administrator access is required for backup and restore.'
		};
		return json(payload, { status: 403 });
	}
	return null;
}

export function requireSystemBackupAdminBff(user: SessionUser): Response | null {
	if (!isSystemBackupAdmin(user)) {
		const payload: BffErrorPayload = {
			code: 'FORBIDDEN',
			message: 'Global administrator access is required for full-system backup and restore.'
		};
		return json(payload, { status: 403 });
	}
	return null;
}

export async function extractValidatedZipFile(
	formData: FormData
): Promise<{ ok: true; file: File } | { ok: false; response: Response }> {
	const entry = formData.get('file');
	if (!(entry instanceof File) || entry.size <= 0 || !entry.name.trim()) {
		const payload: BffErrorPayload = {
			code: 'VALIDATION_ERROR',
			message: 'Please select a backup ZIP file.'
		};
		return { ok: false, response: json(payload, { status: 400 }) };
	}

	if (!isValidZipFilename(entry.name)) {
		const payload: BffErrorPayload = {
			code: 'VALIDATION_ERROR',
			message: 'Only .zip backup archives are supported.'
		};
		return { ok: false, response: json(payload, { status: 400 }) };
	}

	const headerBuffer = await entry.slice(0, 4).arrayBuffer();
	if (!hasZipMagicBytes(new Uint8Array(headerBuffer))) {
		const payload: BffErrorPayload = {
			code: 'VALIDATION_ERROR',
			message: 'The selected file is not a valid ZIP archive.'
		};
		return { ok: false, response: json(payload, { status: 400 }) };
	}

	return { ok: true, file: entry };
}

function projectWarnings(warnings: string[] | null | undefined): string[] {
	if (!Array.isArray(warnings)) {
		return [];
	}
	return warnings.filter((item): item is string => typeof item === 'string').slice(0, 100);
}

export function projectBackupInspect(response: BackupInspectResponse): ProjectedBackupInspect {
	return {
		scope: response.scope === 'ALL_FAMILIES' ? 'ALL_FAMILIES' : 'SINGLE_FAMILY',
		sourceSchemaVersion: Number.isFinite(response.sourceSchemaVersion)
			? response.sourceSchemaVersion
			: 0,
		currentSchemaVersion: Number.isFinite(response.currentSchemaVersion)
			? response.currentSchemaVersion
			: 0,
		migrationRequired: Boolean(response.migrationRequired),
		compatible: Boolean(response.compatible),
		liquibaseChangelog:
			typeof response.liquibaseChangelog === 'string' && response.liquibaseChangelog.trim()
				? response.liquibaseChangelog.trim()
				: null,
		exportedAt: typeof response.exportedAt === 'string' ? response.exportedAt : null,
		sourceFamilyName:
			typeof response.sourceFamilyName === 'string' && response.sourceFamilyName.trim()
				? response.sourceFamilyName.trim()
				: null,
		counts: normalizeBackupCounts(response.counts),
		warnings: projectWarnings(response.warnings),
		incompatibilityReason:
			typeof response.incompatibilityReason === 'string' && response.incompatibilityReason.trim()
				? response.incompatibilityReason.trim()
				: null
	};
}

export function projectBackupRestoreResult(
	response: BackupRestoreResponse
): ProjectedBackupRestoreResult {
	return {
		scope: response.scope === 'ALL_FAMILIES' ? 'ALL_FAMILIES' : 'SINGLE_FAMILY',
		sourceSchemaVersion: Number.isFinite(response.sourceSchemaVersion)
			? response.sourceSchemaVersion
			: 0,
		targetSchemaVersion: Number.isFinite(response.targetSchemaVersion)
			? response.targetSchemaVersion
			: 0,
		reauthenticationRequired: Boolean(response.reauthenticationRequired),
		restoredCounts: normalizeBackupCounts(response.restoredCounts),
		membershipsRelinked:
			typeof response.membershipsRelinked === 'number' &&
			Number.isFinite(response.membershipsRelinked) &&
			response.membershipsRelinked >= 0
				? Math.floor(response.membershipsRelinked)
				: 0,
		warnings: projectWarnings(response.warnings)
	};
}

export function projectBackupJob(response: BackupJobResponse): ProjectedBackupJob {
	return {
		jobId: response.jobId,
		scope: response.scope === 'ALL_FAMILIES' ? 'ALL_FAMILIES' : 'SINGLE_FAMILY',
		status: response.status,
		phase:
			typeof response.phase === 'string' && response.phase.trim() ? response.phase.trim() : null,
		processedItems:
			typeof response.processedItems === 'number' &&
			Number.isFinite(response.processedItems) &&
			response.processedItems >= 0
				? Math.floor(response.processedItems)
				: 0,
		totalItems:
			typeof response.totalItems === 'number' &&
			Number.isFinite(response.totalItems) &&
			response.totalItems >= 0
				? Math.floor(response.totalItems)
				: 0,
		createdAt: typeof response.createdAt === 'string' ? response.createdAt : null,
		startedAt: typeof response.startedAt === 'string' ? response.startedAt : null,
		completedAt: typeof response.completedAt === 'string' ? response.completedAt : null,
		result: response.result ? projectBackupRestoreResult(response.result) : null,
		errorMessage:
			typeof response.errorMessage === 'string' && response.errorMessage.trim()
				? response.errorMessage.trim()
				: null
	};
}
