import type { TranslationKey } from '#lib/i18n/messages.js';
import type { BffErrorPayload } from '#lib/types/people.js';
import {
	isTerminalJobStatus,
	isValidZipFilename,
	type BackupTabScope,
	type ProjectedBackupInspect,
	type ProjectedBackupJob,
	type ProjectedBackupRestoreResult,
	type ProjectedRestoreStartResponse
} from './backup-helpers.js';

const POLL_INTERVAL_MS = 1500;
const MAX_CONSECUTIVE_POLL_ERRORS = 4;

export interface BackupRestoreStateInit {
	initialScope?: BackupTabScope;
	fetchFn?: typeof fetch;
	pollIntervalMs?: number;
}

export class BackupRestoreState {
	selectedScope = $state<BackupTabScope | null>(null);
	selectedFile = $state<File | null>(null);
	fileInputEl = $state<HTMLInputElement | null>(null);

	inspecting = $state(false);
	inspectResult = $state.raw<ProjectedBackupInspect | null>(null);
	inspectErrorKey = $state<TranslationKey | null>(null);
	inspectErrorDetail = $state<string | null>(null);

	updateFamilyMetadata = $state(false);
	confirmModalOpen = $state(false);
	systemAcknowledgeChecked = $state(false);

	submittingRestore = $state(false);
	activeJob = $state.raw<ProjectedBackupJob | null>(null);
	restoreResult = $state.raw<ProjectedBackupRestoreResult | null>(null);
	restoreErrorKey = $state<TranslationKey | null>(null);
	restoreErrorDetail = $state<string | null>(null);
	pollDisconnected = $state(false);
	reauthNoticeAfter401 = $state(false);

	downloadingScope = $state<BackupTabScope | null>(null);

	private readonly fetchFn: typeof fetch;
	private readonly pollIntervalMs: number;
	private pollTimerId: ReturnType<typeof setTimeout> | null = null;
	private downloadTimerId: ReturnType<typeof setTimeout> | null = null;
	private pollGeneration = 0;
	private consecutivePollErrors = 0;

	constructor(init: BackupRestoreStateInit = {}) {
		this.selectedScope = init.initialScope ?? null;
		this.fetchFn = init.fetchFn ?? ((input, initArg) => fetch(input, initArg));
		this.pollIntervalMs = init.pollIntervalMs ?? POLL_INTERVAL_MS;
	}

	resolveScope(isGlobalAdmin: boolean, activeFamilyId: number | null): BackupTabScope {
		if (!isGlobalAdmin) {
			return 'SINGLE_FAMILY';
		}
		if (this.selectedScope !== null) {
			return this.selectedScope;
		}
		return activeFamilyId === null ? 'ALL_FAMILIES' : 'SINGLE_FAMILY';
	}

	get fileValid(): boolean {
		return (
			this.selectedFile !== null &&
			this.selectedFile.size > 0 &&
			isValidZipFilename(this.selectedFile.name)
		);
	}

	get fileInvalid(): boolean {
		return this.selectedFile !== null && !this.fileValid;
	}

	get isRestoring(): boolean {
		return (
			this.submittingRestore ||
			(this.activeJob !== null && !isTerminalJobStatus(this.activeJob.status))
		);
	}

	hasScopeMismatch(scope: BackupTabScope): boolean {
		return this.inspectResult !== null && this.inspectResult.scope !== scope;
	}

	canInspect(scopeAvailable: boolean): boolean {
		return scopeAvailable && this.fileValid && !this.inspecting && !this.isRestoring;
	}

	canOpenRestoreConfirm(scope: BackupTabScope, scopeAvailable: boolean): boolean {
		return (
			scopeAvailable &&
			this.fileValid &&
			this.inspectResult !== null &&
			this.inspectResult.compatible &&
			!this.hasScopeMismatch(scope) &&
			!this.inspecting &&
			!this.isRestoring
		);
	}

	selectScope = (scope: BackupTabScope): void => {
		if (this.selectedScope === scope || this.isRestoring) {
			return;
		}
		this.selectedScope = scope;
		this.resetRestoreFlow();
	};

	setFile = (file: File | null): void => {
		this.selectedFile = file;
		this.inspectResult = null;
		this.inspectErrorKey = null;
		this.inspectErrorDetail = null;
		this.restoreErrorKey = null;
		this.restoreErrorDetail = null;
		this.restoreResult = null;
		this.activeJob = null;
		this.pollDisconnected = false;
		this.reauthNoticeAfter401 = false;
		this.updateFamilyMetadata = false;
		this.stopPolling();
	};

	clearFile = (): void => {
		this.setFile(null);
		if (this.fileInputEl) {
			this.fileInputEl.value = '';
		}
	};

	resetRestoreFlow = (): void => {
		this.stopPolling();
		this.selectedFile = null;
		if (this.fileInputEl) {
			this.fileInputEl.value = '';
		}
		this.inspecting = false;
		this.inspectResult = null;
		this.inspectErrorKey = null;
		this.inspectErrorDetail = null;
		this.updateFamilyMetadata = false;
		this.confirmModalOpen = false;
		this.systemAcknowledgeChecked = false;
		this.submittingRestore = false;
		this.activeJob = null;
		this.restoreResult = null;
		this.restoreErrorKey = null;
		this.restoreErrorDetail = null;
		this.pollDisconnected = false;
		this.reauthNoticeAfter401 = false;
	};

	markDownloadStarted = (scope: BackupTabScope): void => {
		if (this.downloadTimerId !== null) {
			clearTimeout(this.downloadTimerId);
		}
		this.downloadingScope = scope;
		this.downloadTimerId = setTimeout(() => {
			this.downloadingScope = null;
			this.downloadTimerId = null;
		}, 3000);
	};

	openConfirmModal = (scope: BackupTabScope, scopeAvailable: boolean): void => {
		if (!this.canOpenRestoreConfirm(scope, scopeAvailable)) {
			return;
		}
		this.systemAcknowledgeChecked = false;
		this.confirmModalOpen = true;
	};

	closeConfirmModal = (): void => {
		if (this.submittingRestore) {
			return;
		}
		this.confirmModalOpen = false;
		this.systemAcknowledgeChecked = false;
	};

	dismissInspectError = (): void => {
		this.inspectErrorKey = null;
		this.inspectErrorDetail = null;
	};

	dismissRestoreError = (): void => {
		this.restoreErrorKey = null;
		this.restoreErrorDetail = null;
	};

	dismissResult = (): void => {
		this.restoreResult = null;
		this.activeJob = null;
	};

	inspectSelectedFile = async (scopeAvailable: boolean): Promise<void> => {
		if (!this.canInspect(scopeAvailable) || !this.selectedFile) {
			return;
		}

		this.inspecting = true;
		this.inspectResult = null;
		this.inspectErrorKey = null;
		this.inspectErrorDetail = null;
		this.restoreErrorKey = null;
		this.restoreErrorDetail = null;

		try {
			const formData = new FormData();
			formData.set('file', this.selectedFile, this.selectedFile.name);

			const response = await this.fetchFn('/backup-restore/api/inspect', {
				method: 'POST',
				body: formData
			});

			if (!response.ok) {
				const errPayload = await this.readErrorPayload(response);
				this.inspectErrorKey = this.mapInspectErrorKey(response.status);
				this.inspectErrorDetail = errPayload?.message ?? null;
				return;
			}

			this.inspectResult = (await response.json()) as ProjectedBackupInspect;
		} catch {
			this.inspectErrorKey = 'backup.error.network';
			this.inspectErrorDetail = null;
		} finally {
			this.inspecting = false;
		}
	};

	startRestore = async (scope: BackupTabScope, scopeAvailable: boolean): Promise<void> => {
		if (!this.canOpenRestoreConfirm(scope, scopeAvailable) || !this.selectedFile) {
			return;
		}
		if (scope === 'ALL_FAMILIES' && !this.systemAcknowledgeChecked) {
			return;
		}

		this.confirmModalOpen = false;
		this.systemAcknowledgeChecked = false;
		this.submittingRestore = true;
		this.restoreErrorKey = null;
		this.restoreErrorDetail = null;
		this.restoreResult = null;
		this.activeJob = null;
		this.pollDisconnected = false;
		this.reauthNoticeAfter401 = false;
		this.stopPolling();

		try {
			const formData = new FormData();
			formData.set('file', this.selectedFile, this.selectedFile.name);
			if (scope === 'SINGLE_FAMILY') {
				formData.set('updateFamilyMetadata', String(this.updateFamilyMetadata));
			}

			const endpoint =
				scope === 'ALL_FAMILIES'
					? '/backup-restore/api/restore/system'
					: '/backup-restore/api/restore/family';

			const response = await this.fetchFn(endpoint, {
				method: 'POST',
				body: formData
			});

			if (!response.ok) {
				const errPayload = await this.readErrorPayload(response);
				this.restoreErrorKey = this.mapRestoreErrorKey(response.status);
				this.restoreErrorDetail = errPayload?.message ?? null;
				return;
			}

			const payload = (await response.json()) as ProjectedRestoreStartResponse;
			if (!payload.async) {
				this.restoreResult = payload.result;
				return;
			}

			this.activeJob = payload.job;
			if (payload.job.status === 'COMPLETED' && payload.job.result) {
				this.restoreResult = payload.job.result;
				return;
			}
			if (payload.job.status === 'FAILED') {
				this.restoreErrorKey = 'backup.error.restoreFailed';
				this.restoreErrorDetail = payload.job.errorMessage ?? null;
				return;
			}

			this.consecutivePollErrors = 0;
			const generation = ++this.pollGeneration;
			this.scheduleNextPoll(payload.job.jobId, generation);
		} catch {
			this.restoreErrorKey = 'backup.error.network';
			this.restoreErrorDetail = null;
		} finally {
			this.submittingRestore = false;
		}
	};

	retryPoll = (): void => {
		const jobId = this.activeJob?.jobId;
		if (!jobId || (this.activeJob && isTerminalJobStatus(this.activeJob.status))) {
			return;
		}
		this.pollDisconnected = false;
		this.consecutivePollErrors = 0;
		const generation = ++this.pollGeneration;
		void this.pollJob(jobId, generation);
	};

	destroy = (): void => {
		this.stopPolling();
		if (this.downloadTimerId !== null) {
			clearTimeout(this.downloadTimerId);
			this.downloadTimerId = null;
		}
	};

	private stopPolling(): void {
		this.pollGeneration += 1;
		if (this.pollTimerId !== null) {
			clearTimeout(this.pollTimerId);
			this.pollTimerId = null;
		}
	}

	private scheduleNextPoll(jobId: string, generation: number): void {
		if (generation !== this.pollGeneration) {
			return;
		}
		this.pollTimerId = setTimeout(() => {
			this.pollTimerId = null;
			void this.pollJob(jobId, generation);
		}, this.pollIntervalMs);
	}

	private async pollJob(jobId: string, generation: number): Promise<void> {
		if (generation !== this.pollGeneration) {
			return;
		}

		try {
			const response = await this.fetchFn(`/backup-restore/api/jobs/${encodeURIComponent(jobId)}`, {
				method: 'GET'
			});

			if (generation !== this.pollGeneration) {
				return;
			}

			if (response.status === 401) {
				this.stopPolling();
				if (this.activeJob?.scope === 'ALL_FAMILIES') {
					this.reauthNoticeAfter401 = true;
				} else {
					this.restoreErrorKey = 'backup.error.sessionExpired';
				}
				return;
			}

			if (!response.ok) {
				this.handleTransientPollError(jobId, generation);
				return;
			}

			const job = (await response.json()) as ProjectedBackupJob;
			if (generation !== this.pollGeneration) {
				return;
			}

			this.consecutivePollErrors = 0;
			this.pollDisconnected = false;
			this.activeJob = job;

			if (job.status === 'COMPLETED') {
				this.stopPolling();
				if (job.result) {
					this.restoreResult = job.result;
				}
				return;
			}

			if (job.status === 'FAILED') {
				this.stopPolling();
				this.restoreErrorKey = 'backup.error.restoreFailed';
				this.restoreErrorDetail = job.errorMessage ?? null;
				return;
			}

			this.scheduleNextPoll(jobId, generation);
		} catch {
			if (generation !== this.pollGeneration) {
				return;
			}
			this.handleTransientPollError(jobId, generation);
		}
	}

	private handleTransientPollError(jobId: string, generation: number): void {
		this.consecutivePollErrors += 1;
		if (this.consecutivePollErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
			this.pollDisconnected = true;
			return;
		}
		this.scheduleNextPoll(jobId, generation);
	}

	private async readErrorPayload(response: Response): Promise<BffErrorPayload | null> {
		try {
			const data = (await response.json()) as BffErrorPayload;
			return data && typeof data === 'object' ? data : null;
		} catch {
			return null;
		}
	}

	private mapInspectErrorKey(status: number): TranslationKey {
		if (status === 401) return 'backup.error.sessionExpired';
		if (status === 403) return 'backup.error.inspectForbidden';
		if (status === 400 || status === 422) return 'backup.error.invalidArchive';
		return 'backup.error.inspectFailed';
	}

	private mapRestoreErrorKey(status: number): TranslationKey {
		if (status === 401) return 'backup.error.sessionExpired';
		if (status === 403) return 'backup.error.forbidden';
		if (status === 409) return 'backup.error.conflictInProgress';
		if (status === 400 || status === 422) return 'backup.error.invalidArchive';
		return 'backup.error.restoreFailed';
	}
}
