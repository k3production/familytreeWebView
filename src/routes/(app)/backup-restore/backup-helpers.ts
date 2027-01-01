import type { BackupCounts, BackupJobStatus, BackupScope } from '#lib/types/api.js';

export type BackupTabScope = 'SINGLE_FAMILY' | 'ALL_FAMILIES';

export interface ProjectedBackupCounts {
	families: number;
	users: number;
	memberships: number;
	additionalFieldDefinitions: number;
	persons: number;
	personAdditionalFieldValues: number;
	personPhotos: number;
	parentChildRelationships: number;
	partnershipRelationships: number;
	changeRequests: number;
	stagedPhotos: number;
}

export interface ProjectedBackupInspect {
	scope: BackupScope;
	sourceSchemaVersion: number;
	currentSchemaVersion: number;
	migrationRequired: boolean;
	compatible: boolean;
	liquibaseChangelog: string | null;
	exportedAt: string | null;
	sourceFamilyName: string | null;
	counts: ProjectedBackupCounts;
	warnings: string[];
	incompatibilityReason: string | null;
}

export interface ProjectedBackupRestoreResult {
	scope: BackupScope;
	sourceSchemaVersion: number;
	targetSchemaVersion: number;
	reauthenticationRequired: boolean;
	restoredCounts: ProjectedBackupCounts;
	membershipsRelinked: number;
	warnings: string[];
}

export interface ProjectedBackupJob {
	jobId: string;
	scope: BackupScope;
	status: BackupJobStatus;
	phase: string | null;
	processedItems: number;
	totalItems: number;
	createdAt: string | null;
	startedAt: string | null;
	completedAt: string | null;
	result: ProjectedBackupRestoreResult | null;
	errorMessage: string | null;
}

export type ProjectedRestoreStartResponse =
	{ async: true; job: ProjectedBackupJob } | { async: false; result: ProjectedBackupRestoreResult };

export const BACKUP_JOB_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function isValidBackupJobId(jobId: string | undefined): jobId is string {
	return typeof jobId === 'string' && BACKUP_JOB_ID_PATTERN.test(jobId.trim());
}

export function isValidZipFilename(name: string): boolean {
	return name.trim().toLowerCase().endsWith('.zip');
}

export function hasZipMagicBytes(bytes: Uint8Array): boolean {
	if (bytes.length < 4) {
		return false;
	}
	if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
		return false;
	}
	const b2 = bytes[2];
	const b3 = bytes[3];
	return (
		(b2 === 0x03 && b3 === 0x04) || (b2 === 0x05 && b3 === 0x06) || (b2 === 0x07 && b3 === 0x08)
	);
}

export function sanitizeDownloadFilename(
	contentDisposition: string | null,
	fallback: string
): string {
	if (!contentDisposition) {
		return fallback;
	}
	const quotedMatch = /filename="([^"]+)"/i.exec(contentDisposition);
	const unquotedMatch = /filename=([^;\s]+)/i.exec(contentDisposition);
	const raw = (quotedMatch?.[1] ?? unquotedMatch?.[1] ?? '').trim();
	if (!raw) {
		return fallback;
	}
	const basename = raw.split(/[\\/]/).pop() ?? '';
	const cleaned = basename
		.replace(/[^A-Za-z0-9._-]/g, '_')
		.replace(/\.{2,}/g, '_')
		.replace(/^\.+/, '');
	if (!cleaned || !cleaned.toLowerCase().endsWith('.zip')) {
		return fallback;
	}
	return cleaned.slice(0, 120);
}

export function computeJobProgressPercent(
	status: BackupJobStatus,
	processedItems: number,
	totalItems: number
): number {
	if (status === 'COMPLETED') {
		return 100;
	}
	if (status === 'QUEUED') {
		return 5;
	}
	if (status === 'VALIDATING') {
		return 15;
	}
	if (status === 'RESTORING') {
		if (Number.isFinite(totalItems) && totalItems > 0 && Number.isFinite(processedItems)) {
			const ratio = Math.min(1, Math.max(0, processedItems / totalItems));
			return Math.min(99, Math.max(20, Math.round(20 + ratio * 79)));
		}
		return 50;
	}
	return 0;
}

export function isTerminalJobStatus(status: BackupJobStatus): boolean {
	return status === 'COMPLETED' || status === 'FAILED';
}

export function normalizeBackupCounts(counts?: BackupCounts | null): ProjectedBackupCounts {
	const toSafeInt = (value: unknown): number =>
		typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

	return {
		families: toSafeInt(counts?.families),
		users: toSafeInt(counts?.users),
		memberships: toSafeInt(counts?.memberships),
		additionalFieldDefinitions: toSafeInt(counts?.additionalFieldDefinitions),
		persons: toSafeInt(counts?.persons),
		personAdditionalFieldValues: toSafeInt(counts?.personAdditionalFieldValues),
		personPhotos: toSafeInt(counts?.personPhotos),
		parentChildRelationships: toSafeInt(counts?.parentChildRelationships),
		partnershipRelationships: toSafeInt(counts?.partnershipRelationships),
		changeRequests: toSafeInt(counts?.changeRequests),
		stagedPhotos: toSafeInt(counts?.stagedPhotos)
	};
}

export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) {
		return '0 B';
	}
	if (bytes < 1024) {
		return `${Math.round(bytes)} B`;
	}
	const units = ['KB', 'MB', 'GB'];
	let value = bytes / 1024;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex += 1;
	}
	return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}
