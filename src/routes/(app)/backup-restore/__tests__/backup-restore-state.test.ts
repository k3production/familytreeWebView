import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
	ProjectedBackupInspect,
	ProjectedBackupJob,
	ProjectedBackupRestoreResult
} from '../backup-helpers.js';
import { BackupRestoreState } from '../backup-restore-state.svelte.js';

function createZipFile(name = 'familytree-backup.zip'): File {
	return new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00])], name, {
		type: 'application/zip'
	});
}

function makeInspect(overrides: Partial<ProjectedBackupInspect> = {}): ProjectedBackupInspect {
	return {
		scope: 'SINGLE_FAMILY',
		sourceSchemaVersion: 1,
		currentSchemaVersion: 1,
		migrationRequired: false,
		compatible: true,
		liquibaseChangelog: '001-init.yaml',
		exportedAt: '2027-01-01T10:00:00Z',
		sourceFamilyName: 'Santoso Family',
		counts: {
			families: 1,
			users: 0,
			memberships: 0,
			additionalFieldDefinitions: 2,
			persons: 25,
			personAdditionalFieldValues: 10,
			personPhotos: 5,
			parentChildRelationships: 20,
			partnershipRelationships: 8,
			changeRequests: 0,
			stagedPhotos: 0
		},
		warnings: [],
		incompatibilityReason: null,
		...overrides
	};
}

function makeRestoreResult(
	overrides: Partial<ProjectedBackupRestoreResult> = {}
): ProjectedBackupRestoreResult {
	return {
		scope: 'SINGLE_FAMILY',
		sourceSchemaVersion: 1,
		targetSchemaVersion: 1,
		reauthenticationRequired: false,
		restoredCounts: makeInspect().counts,
		membershipsRelinked: 3,
		warnings: [],
		...overrides
	};
}

describe('BackupRestoreState async restore lifecycle', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('requires compatible matching-scope inspection before enabling restore', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
			new Response(JSON.stringify(makeInspect({ scope: 'ALL_FAMILIES' })), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			})
		);

		const state = new BackupRestoreState({
			initialScope: 'SINGLE_FAMILY',
			fetchFn: fetchMock,
			pollIntervalMs: 10
		});

		state.setFile(createZipFile());
		expect(state.canInspect(true)).toBe(true);
		expect(state.canOpenRestoreConfirm('SINGLE_FAMILY', true)).toBe(false);

		await state.inspectSelectedFile(true);
		expect(state.inspectResult?.scope).toBe('ALL_FAMILIES');
		expect(state.hasScopeMismatch('SINGLE_FAMILY')).toBe(true);
		expect(state.canOpenRestoreConfirm('SINGLE_FAMILY', true)).toBe(false);

		state.destroy();
	});

	it('polls an async restore job until COMPLETED and populates restoreResult', async () => {
		vi.useFakeTimers();

		const queuedJob: ProjectedBackupJob = {
			jobId: 'job-123',
			scope: 'SINGLE_FAMILY',
			status: 'QUEUED',
			phase: 'Queued',
			processedItems: 0,
			totalItems: 10,
			createdAt: '2027-01-01T10:00:00Z',
			startedAt: null,
			completedAt: null,
			result: null,
			errorMessage: null
		};
		const restoringJob: ProjectedBackupJob = {
			...queuedJob,
			status: 'RESTORING',
			phase: 'Restoring persons',
			processedItems: 5
		};
		const completedJob: ProjectedBackupJob = {
			...queuedJob,
			status: 'COMPLETED',
			phase: 'Done',
			processedItems: 10,
			result: makeRestoreResult()
		};

		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(new Response(JSON.stringify(makeInspect()), { status: 200 }))
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ async: true, job: queuedJob }), { status: 202 })
			)
			.mockResolvedValueOnce(new Response(JSON.stringify(restoringJob), { status: 200 }))
			.mockResolvedValueOnce(new Response(JSON.stringify(completedJob), { status: 200 }));

		const state = new BackupRestoreState({
			initialScope: 'SINGLE_FAMILY',
			fetchFn: fetchMock,
			pollIntervalMs: 50
		});

		state.setFile(createZipFile());
		await state.inspectSelectedFile(true);
		expect(state.canOpenRestoreConfirm('SINGLE_FAMILY', true)).toBe(true);

		await state.startRestore('SINGLE_FAMILY', true);
		expect(state.activeJob?.status).toBe('QUEUED');
		expect(state.isRestoring).toBe(true);

		await vi.advanceTimersByTimeAsync(50);
		expect(state.activeJob?.status).toBe('RESTORING');
		expect(state.activeJob?.processedItems).toBe(5);

		await vi.advanceTimersByTimeAsync(50);
		expect(state.activeJob?.status).toBe('COMPLETED');
		expect(state.isRestoring).toBe(false);
		expect(state.restoreResult?.membershipsRelinked).toBe(3);

		state.destroy();
	});

	it('surfaces 409 Conflict when another restore job is already running', async () => {
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(new Response(JSON.stringify(makeInspect()), { status: 200 }))
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ code: 'CONFLICT', message: 'Restore already running.' }), {
					status: 409
				})
			);

		const state = new BackupRestoreState({
			initialScope: 'SINGLE_FAMILY',
			fetchFn: fetchMock
		});

		state.setFile(createZipFile());
		await state.inspectSelectedFile(true);
		await state.startRestore('SINGLE_FAMILY', true);

		expect(state.restoreErrorKey).toBe('backup.error.conflictInProgress');
		expect(state.isRestoring).toBe(false);
		state.destroy();
	});

	it('requires explicit acknowledgement for full-system restore and handles 401 re-auth cleanly', async () => {
		vi.useFakeTimers();

		const queuedJob: ProjectedBackupJob = {
			jobId: 'sys-job-1',
			scope: 'ALL_FAMILIES',
			status: 'QUEUED',
			phase: 'Queued',
			processedItems: 0,
			totalItems: 100,
			createdAt: '2027-01-01T10:00:00Z',
			startedAt: null,
			completedAt: null,
			result: null,
			errorMessage: null
		};

		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				new Response(JSON.stringify(makeInspect({ scope: 'ALL_FAMILIES' })), { status: 200 })
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ async: true, job: queuedJob }), { status: 202 })
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: 'Session expired.' }), {
					status: 401
				})
			);

		const state = new BackupRestoreState({
			initialScope: 'ALL_FAMILIES',
			fetchFn: fetchMock,
			pollIntervalMs: 50
		});

		state.setFile(createZipFile('system.zip'));
		await state.inspectSelectedFile(true);

		// Without checkbox acknowledgement, startRestore does not call fetch
		await state.startRestore('ALL_FAMILIES', true);
		expect(fetchMock).toHaveBeenCalledTimes(1);

		state.systemAcknowledgeChecked = true;
		await state.startRestore('ALL_FAMILIES', true);
		expect(fetchMock).toHaveBeenCalledTimes(2);

		await vi.advanceTimersByTimeAsync(50);
		expect(state.reauthNoticeAfter401).toBe(true);
		state.destroy();
	});
});
