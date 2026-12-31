import type { TranslationKey } from '#lib/i18n/messages.js';
import type {
	CreatePersonRequest,
	PartnershipStatus,
	PersonSex,
	PiiVisibility
} from '#lib/types/api.js';
import type { ProjectedPersonSummary } from '#lib/types/people.js';
import { BffClientError, createPeopleBffClient, type PeopleBffClient } from './people-api.js';
import {
	createNumberSet,
	getCurrentDate,
	isDateRangeInvalid,
	mergeAndDedupePersonResults,
	validateFlexibleDate,
	validatePhotoDimensions,
	validatePhotoFileBasics
} from './validation.js';

export type StepStatus = 'idle' | 'pending' | 'succeeded' | 'failed';
export type RelationshipRole = 'parent' | 'child' | 'partnership';

export interface RelationshipRow {
	rowId: string;
	selectedPerson: ProjectedPersonSummary | null;
	stepStatus: StepStatus;
	createdRelationshipId: number | null;
	errorKey: TranslationKey | null;
	errorMessage: string | null;
}

export interface PartnershipRow extends RelationshipRow {
	status: PartnershipStatus;
	startDate: string;
	endDate: string;
	startDateErrorKey: TranslationKey | null;
	endDateErrorKey: TranslationKey | null;
	fieldErrors: Record<string, string>;
}

export interface QuickAddTarget {
	role: RelationshipRole;
	rowId: string;
	initialName: string;
}

export interface QuickAddedRecord {
	id: number;
	fullName: string;
}

export interface PhotoMetadata {
	dataUrl: string;
	width: number;
	height: number;
}

export type PhotoMetadataReader = (file: File) => Promise<PhotoMetadata>;

export interface AddMemberStateOptions {
	api?: PeopleBffClient;
	canUploadPhoto?: boolean | (() => boolean);
	hasActiveFamily?: boolean | (() => boolean);
	readPhotoMetadata?: PhotoMetadataReader;
	onUnauthorized?: () => void;
	onNavigateAway?: () => void;
	nowProvider?: () => Date;
}

function defaultReadPhotoMetadata(file: File): Promise<PhotoMetadata> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error('read_failed'));
		reader.onload = () => {
			const dataUrl = typeof reader.result === 'string' ? reader.result : '';
			if (!dataUrl) {
				reject(new Error('empty_data_url'));
				return;
			}
			const img = new Image();
			img.onload = () => {
				resolve({
					dataUrl,
					width: img.naturalWidth,
					height: img.naturalHeight
				});
			};
			img.onerror = () => reject(new Error('image_load_failed'));
			img.src = dataUrl;
		};
		reader.readAsDataURL(file);
	});
}

function createEmptyRelationshipRow(rowId: string): RelationshipRow {
	return {
		rowId,
		selectedPerson: null,
		stepStatus: 'idle',
		createdRelationshipId: null,
		errorKey: null,
		errorMessage: null
	};
}

function createEmptyPartnershipRow(rowId: string): PartnershipRow {
	return {
		rowId,
		selectedPerson: null,
		status: 'SPOUSE',
		startDate: '',
		endDate: '',
		stepStatus: 'idle',
		createdRelationshipId: null,
		errorKey: null,
		errorMessage: null,
		startDateErrorKey: null,
		endDateErrorKey: null,
		fieldErrors: {}
	};
}

export class AddMemberState {
	private readonly api: PeopleBffClient;
	private readonly readPhotoMetadata: PhotoMetadataReader;
	private readonly onUnauthorized: () => void;
	private readonly onNavigateAway: () => void;
	private readonly nowProvider: () => Date;
	private readonly canUploadPhotoGetter: () => boolean;
	private readonly hasActiveFamilyGetter: () => boolean;
	private rowCounter = 0;

	get canUploadPhoto(): boolean {
		return this.canUploadPhotoGetter();
	}

	get hasActiveFamily(): boolean {
		return this.hasActiveFamilyGetter();
	}

	// Main person form fields
	fullName = $state('');
	dateOfBirth = $state('');
	dateOfDeath = $state('');
	placeOfBirth = $state('');
	sex = $state<'' | PersonSex>('');
	alias = $state('');
	address = $state('');
	piiVisibility = $state<PiiVisibility>('MASKED');

	// Main form validation & API errors
	fieldErrorKeys = $state<Record<string, TranslationKey>>({});
	apiFieldErrors = $state<Record<string, string>>({});
	bannerErrorKey = $state<TranslationKey | null>(null);
	bannerErrorMessage = $state<string | null>(null);
	bannerSuccessPersonName = $state<string | null>(null);
	bannerSuccessPersonId = $state<string | null>(null);

	// Duplicate-name warning (non-blocking)
	duplicateMatches = $state<ProjectedPersonSummary[]>([]);
	duplicateCheckPending = $state(false);
	duplicateWarningDismissed = $state(false);
	lastCheckedFullName = $state('');

	// Photo state
	photoFile = $state<File | null>(null);
	photoPreviewDataUrl = $state<string | null>(null);
	photoErrorKey = $state<TranslationKey | null>(null);
	photoErrorMessage = $state<string | null>(null);
	photoStepStatus = $state<StepStatus>('idle');
	uploadedPhotoId = $state<number | null>(null);

	// Relationship tables (defaults: 2 parents, 1 child, 1 partnership)
	parentRows = $state<RelationshipRow[]>([]);
	childRows = $state<RelationshipRow[]>([]);
	partnershipRows = $state<PartnershipRow[]>([]);

	// Save orchestration & created-by-this-flow tracking
	saving = $state(false);
	cleaningUp = $state(false);
	createdMainPersonId = $state<number | null>(null);
	createdMainPersonUrlId = $state<string | null>(null);
	mainPersonStepStatus = $state<StepStatus>('idle');
	quickAddedPersons = $state<QuickAddedRecord[]>([]);
	hasPartialFailure = $state(false);
	cleanupFailures = $state<string[]>([]);

	// Modals
	quickAddTarget = $state<QuickAddTarget | null>(null);
	quickAddFullName = $state('');
	quickAddSex = $state<'' | PersonSex>('');
	quickAddDateOfBirth = $state('');
	quickAddSubmitting = $state(false);
	quickAddFieldErrorKeys = $state<Record<string, TranslationKey>>({});
	quickAddApiFieldErrors = $state<Record<string, string>>({});
	quickAddErrorMessage = $state<string | null>(null);

	discardModalOpen = $state(false);
	cancelCleanupModalOpen = $state(false);

	constructor(options: AddMemberStateOptions = {}) {
		this.api = options.api ?? createPeopleBffClient();
		const canUploadOpt = options.canUploadPhoto ?? true;
		const hasFamilyOpt = options.hasActiveFamily ?? true;
		this.canUploadPhotoGetter =
			typeof canUploadOpt === 'function' ? canUploadOpt : () => canUploadOpt;
		this.hasActiveFamilyGetter =
			typeof hasFamilyOpt === 'function' ? hasFamilyOpt : () => hasFamilyOpt;
		this.readPhotoMetadata = options.readPhotoMetadata ?? defaultReadPhotoMetadata;
		this.onUnauthorized = options.onUnauthorized ?? (() => {});
		this.onNavigateAway = options.onNavigateAway ?? (() => {});
		this.nowProvider = options.nowProvider ?? getCurrentDate;

		this.initDefaultRows();
	}

	private nextRowId(prefix: string): string {
		this.rowCounter += 1;
		return `${prefix}-${this.rowCounter}`;
	}

	private initDefaultRows(): void {
		this.parentRows = [
			createEmptyRelationshipRow(this.nextRowId('parent')),
			createEmptyRelationshipRow(this.nextRowId('parent'))
		];
		this.childRows = [createEmptyRelationshipRow(this.nextRowId('child'))];
		this.partnershipRows = [createEmptyPartnershipRow(this.nextRowId('partnership'))];
	}

	get createdParentChildCount(): number {
		return (
			this.parentRows.filter((r) => r.createdRelationshipId !== null).length +
			this.childRows.filter((r) => r.createdRelationshipId !== null).length
		);
	}

	get createdPartnershipCount(): number {
		return this.partnershipRows.filter((r) => r.createdRelationshipId !== null).length;
	}

	get totalCreatedRelationshipsCount(): number {
		return this.createdParentChildCount + this.createdPartnershipCount;
	}

	get hasCreatedRecords(): boolean {
		return (
			this.createdMainPersonId !== null ||
			this.uploadedPhotoId !== null ||
			this.totalCreatedRelationshipsCount > 0 ||
			this.quickAddedPersons.length > 0
		);
	}

	get canSubmit(): boolean {
		return (
			!this.saving && !this.cleaningUp && this.hasActiveFamily && this.fullName.trim().length > 0
		);
	}

	isQuickAddedPerson(personId: number): boolean {
		return this.quickAddedPersons.some((p) => p.id === personId);
	}

	getExcludedIdsForRow(role: RelationshipRole, rowId: string): ReadonlySet<number> {
		const excluded = createNumberSet();
		if (this.createdMainPersonId !== null) {
			excluded.add(this.createdMainPersonId);
		}

		if (role === 'parent') {
			for (const row of this.parentRows) {
				if (row.rowId !== rowId && row.selectedPerson) {
					excluded.add(row.selectedPerson.id);
				}
			}
			for (const row of this.childRows) {
				if (row.selectedPerson) {
					excluded.add(row.selectedPerson.id);
				}
			}
		} else if (role === 'child') {
			for (const row of this.childRows) {
				if (row.rowId !== rowId && row.selectedPerson) {
					excluded.add(row.selectedPerson.id);
				}
			}
			for (const row of this.parentRows) {
				if (row.selectedPerson) {
					excluded.add(row.selectedPerson.id);
				}
			}
		} else {
			for (const row of this.partnershipRows) {
				if (row.rowId !== rowId && row.selectedPerson) {
					excluded.add(row.selectedPerson.id);
				}
			}
		}

		return excluded;
	}

	// Duplicate-name check (non-blocking)
	checkDuplicateFullName = async (): Promise<void> => {
		const trimmed = this.fullName.trim();
		if (trimmed.length < 2 || !this.hasActiveFamily) {
			this.duplicateMatches = [];
			this.lastCheckedFullName = trimmed;
			return;
		}
		if (trimmed.toLowerCase() === this.lastCheckedFullName.toLowerCase()) {
			return;
		}

		this.duplicateCheckPending = true;
		try {
			const results = await this.api.searchPersons({ fullName: trimmed }, 5);
			const normalized = trimmed.toLowerCase();
			this.duplicateMatches = results.filter(
				(p) =>
					p.id !== this.createdMainPersonId && p.fullName.trim().toLowerCase().includes(normalized)
			);
			this.duplicateWarningDismissed = false;
			this.lastCheckedFullName = trimmed;
		} catch (err) {
			if (err instanceof BffClientError && err.status === 401) {
				this.onUnauthorized();
			}
			// Non-blocking: ignore transient search failures on duplicate check
		} finally {
			this.duplicateCheckPending = false;
		}
	};

	dismissDuplicateWarning = (): void => {
		this.duplicateWarningDismissed = true;
	};

	dismissSuccessBanner = (): void => {
		this.bannerSuccessPersonName = null;
		this.bannerSuccessPersonId = null;
	};

	dismissErrorBanner = (): void => {
		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
	};

	// Photo selection & validation
	selectPhoto = async (file: File | null): Promise<void> => {
		this.photoErrorKey = null;
		this.photoErrorMessage = null;

		if (!file) {
			return;
		}

		const basicError = validatePhotoFileBasics(file);
		if (basicError) {
			this.photoErrorKey = basicError;
			return;
		}

		try {
			const metadata = await this.readPhotoMetadata(file);
			const dimError = validatePhotoDimensions(metadata.width, metadata.height);
			if (dimError) {
				this.photoErrorKey = dimError;
				return;
			}

			this.photoFile = file;
			this.photoPreviewDataUrl = metadata.dataUrl;
			this.photoStepStatus = 'idle';
		} catch {
			this.photoErrorKey = 'people.add.error.photoLoadFailed';
		}
	};

	removePhoto = (): void => {
		this.photoFile = null;
		this.photoPreviewDataUrl = null;
		this.photoErrorKey = null;
		this.photoErrorMessage = null;
		this.photoStepStatus = 'idle';
	};

	// Relationship row management
	addRow = (role: RelationshipRole): void => {
		if (role === 'parent') {
			this.parentRows = [...this.parentRows, createEmptyRelationshipRow(this.nextRowId('parent'))];
		} else if (role === 'child') {
			this.childRows = [...this.childRows, createEmptyRelationshipRow(this.nextRowId('child'))];
		} else {
			this.partnershipRows = [
				...this.partnershipRows,
				createEmptyPartnershipRow(this.nextRowId('partnership'))
			];
		}
	};

	removeRow = (role: RelationshipRole, rowId: string): void => {
		if (role === 'parent') {
			this.parentRows = this.parentRows.filter(
				(r) => r.rowId !== rowId || r.createdRelationshipId !== null
			);
		} else if (role === 'child') {
			this.childRows = this.childRows.filter(
				(r) => r.rowId !== rowId || r.createdRelationshipId !== null
			);
		} else {
			this.partnershipRows = this.partnershipRows.filter(
				(r) => r.rowId !== rowId || r.createdRelationshipId !== null
			);
		}
		this.validateRelationshipConflicts();
	};

	selectPersonForRow = (
		role: RelationshipRole,
		rowId: string,
		person: ProjectedPersonSummary | null
	): void => {
		const updateRow = <T extends RelationshipRow>(rows: T[]): T[] =>
			rows.map((r) =>
				r.rowId === rowId
					? {
							...r,
							selectedPerson: person,
							errorKey: null,
							errorMessage: null,
							stepStatus: r.createdRelationshipId !== null ? r.stepStatus : 'idle'
						}
					: r
			);

		if (role === 'parent') {
			this.parentRows = updateRow(this.parentRows);
		} else if (role === 'child') {
			this.childRows = updateRow(this.childRows);
		} else {
			this.partnershipRows = updateRow(this.partnershipRows);
		}

		this.validateRelationshipConflicts();
	};

	updatePartnershipRow = (
		rowId: string,
		patch: Partial<Pick<PartnershipRow, 'status' | 'startDate' | 'endDate'>>
	): void => {
		this.partnershipRows = this.partnershipRows.map((row) =>
			row.rowId === rowId
				? {
						...row,
						...patch,
						startDateErrorKey: null,
						endDateErrorKey: null,
						fieldErrors: {}
					}
				: row
		);
	};

	// Search with fullName first, alias fallback if empty, merge/dedupe by id
	searchPeopleForRow = async (
		role: RelationshipRole,
		rowId: string,
		rawQuery: string
	): Promise<ProjectedPersonSummary[]> => {
		const query = rawQuery.trim();
		if (query.length < 2 || !this.hasActiveFamily) {
			return [];
		}

		try {
			const fullNameHits = await this.api.searchPersons({ fullName: query }, 10);
			let aliasHits: ProjectedPersonSummary[] = [];
			if (fullNameHits.length === 0) {
				aliasHits = await this.api.searchPersons({ alias: query }, 10);
			}
			const excluded = this.getExcludedIdsForRow(role, rowId);
			return mergeAndDedupePersonResults(fullNameHits, aliasHits, excluded);
		} catch (err) {
			if (err instanceof BffClientError && err.status === 401) {
				this.onUnauthorized();
			}
			throw err;
		}
	};

	// Quick-add modal
	openQuickAddModal = (role: RelationshipRole, rowId: string, initialName = ''): void => {
		this.quickAddTarget = { role, rowId, initialName };
		this.quickAddFullName = initialName.trim();
		this.quickAddSex = '';
		this.quickAddDateOfBirth = '';
		this.quickAddFieldErrorKeys = {};
		this.quickAddApiFieldErrors = {};
		this.quickAddErrorMessage = null;
	};

	closeQuickAddModal = (): void => {
		if (this.quickAddSubmitting) {
			return;
		}
		this.quickAddTarget = null;
		this.quickAddFieldErrorKeys = {};
		this.quickAddApiFieldErrors = {};
		this.quickAddErrorMessage = null;
	};

	submitQuickAdd = async (): Promise<boolean> => {
		if (this.quickAddSubmitting || !this.quickAddTarget) {
			return false;
		}

		const fieldErrorKeys: Record<string, TranslationKey> = {};
		const trimmedName = this.quickAddFullName.trim();
		if (!trimmedName) {
			fieldErrorKeys.fullName = 'people.add.error.fullNameRequired';
		}
		if (this.quickAddSex !== 'M' && this.quickAddSex !== 'F') {
			fieldErrorKeys.sex = 'people.add.error.sexRequired';
		}
		if (this.quickAddDateOfBirth.trim()) {
			const dobErr = validateFlexibleDate(this.quickAddDateOfBirth, this.nowProvider());
			if (dobErr) {
				fieldErrorKeys.dateOfBirth = dobErr;
			}
		}

		this.quickAddFieldErrorKeys = fieldErrorKeys;
		this.quickAddApiFieldErrors = {};
		this.quickAddErrorMessage = null;

		if (Object.keys(fieldErrorKeys).length > 0) {
			return false;
		}

		this.quickAddSubmitting = true;
		const target = this.quickAddTarget;
		try {
			const payload: CreatePersonRequest = {
				fullName: trimmedName,
				sex: this.quickAddSex as PersonSex,
				...(this.quickAddDateOfBirth.trim() ? { dateOfBirth: this.quickAddDateOfBirth.trim() } : {})
			};
			const created = await this.api.createPerson(payload);
			this.quickAddedPersons = [
				...this.quickAddedPersons,
				{ id: created.id, fullName: created.fullName }
			];
			this.selectPersonForRow(target.role, target.rowId, created);
			this.quickAddTarget = null;
			return true;
		} catch (err) {
			if (err instanceof BffClientError) {
				if (err.status === 401) {
					this.onUnauthorized();
					return false;
				}
				this.quickAddApiFieldErrors = err.fieldErrors;
				this.quickAddErrorMessage = err.message;
			} else {
				this.quickAddErrorMessage = 'Network error. Please try again.';
			}
			return false;
		} finally {
			this.quickAddSubmitting = false;
		}
	};

	// Validation
	validateRelationshipConflicts = (): boolean => {
		let valid = true;

		// Clear previous client conflict errorKeys (keep API errors only cleared on re-save)
		const clearClientErrors = <T extends RelationshipRow>(rows: T[]): T[] =>
			rows.map((r) => ({ ...r, errorKey: null }));

		const parents = clearClientErrors(this.parentRows);
		const children = clearClientErrors(this.childRows);
		const partnerships = clearClientErrors(this.partnershipRows);

		const parentIds = createNumberSet();
		for (const row of parents) {
			if (!row.selectedPerson) continue;
			const id = row.selectedPerson.id;
			if (this.createdMainPersonId !== null && id === this.createdMainPersonId) {
				row.errorKey = 'people.add.error.selfRelationship';
				valid = false;
			} else if (parentIds.has(id)) {
				row.errorKey = 'people.add.error.duplicateInRole';
				valid = false;
			} else {
				parentIds.add(id);
			}
		}

		const childIds = createNumberSet();
		for (const row of children) {
			if (!row.selectedPerson) continue;
			const id = row.selectedPerson.id;
			if (this.createdMainPersonId !== null && id === this.createdMainPersonId) {
				row.errorKey = 'people.add.error.selfRelationship';
				valid = false;
			} else if (childIds.has(id)) {
				row.errorKey = 'people.add.error.duplicateInRole';
				valid = false;
			} else if (parentIds.has(id)) {
				row.errorKey = 'people.add.error.parentChildConflict';
				valid = false;
			} else {
				childIds.add(id);
			}
		}

		const partnerIds = createNumberSet();
		for (const row of partnerships) {
			if (!row.selectedPerson) continue;
			const id = row.selectedPerson.id;
			if (this.createdMainPersonId !== null && id === this.createdMainPersonId) {
				row.errorKey = 'people.add.error.selfRelationship';
				valid = false;
			} else if (partnerIds.has(id)) {
				row.errorKey = 'people.add.error.duplicateInRole';
				valid = false;
			} else {
				partnerIds.add(id);
			}
		}

		this.parentRows = parents;
		this.childRows = children;
		this.partnershipRows = partnerships;

		return valid;
	};

	validateAll = (): boolean => {
		const now = this.nowProvider();
		const fieldErrorKeys: Record<string, TranslationKey> = {};

		if (!this.fullName.trim()) {
			fieldErrorKeys.fullName = 'people.add.error.fullNameRequired';
		}

		const dobErr = validateFlexibleDate(this.dateOfBirth, now);
		if (dobErr) {
			fieldErrorKeys.dateOfBirth = dobErr;
		}

		const dodErr = validateFlexibleDate(this.dateOfDeath, now);
		if (dodErr) {
			fieldErrorKeys.dateOfDeath = dodErr;
		}

		if (
			!dobErr &&
			!dodErr &&
			isDateRangeInvalid(this.dateOfBirth, this.dateOfDeath, { blockYearMismatch: true })
		) {
			fieldErrorKeys.dateOfDeath = 'people.add.error.deathBeforeBirth';
		}

		this.fieldErrorKeys = fieldErrorKeys;
		this.apiFieldErrors = {};

		let partnershipsValid = true;
		this.partnershipRows = this.partnershipRows.map((row) => {
			if (!row.selectedPerson) {
				return { ...row, startDateErrorKey: null, endDateErrorKey: null, fieldErrors: {} };
			}
			const startErr = validateFlexibleDate(row.startDate, now);
			let endErr = validateFlexibleDate(row.endDate, now);
			if (!startErr && !endErr && isDateRangeInvalid(row.startDate, row.endDate)) {
				endErr = 'people.add.error.endBeforeStart';
			}
			if (startErr || endErr) {
				partnershipsValid = false;
			}
			return {
				...row,
				startDateErrorKey: startErr,
				endDateErrorKey: endErr,
				fieldErrors: {}
			};
		});

		const conflictsValid = this.validateRelationshipConflicts();
		const photoValid = this.photoErrorKey === null;

		const allValid =
			Object.keys(fieldErrorKeys).length === 0 && partnershipsValid && conflictsValid && photoValid;

		if (!allValid) {
			this.bannerErrorKey = 'people.add.error.fixValidation';
			this.bannerErrorMessage = null;
		}

		return allValid;
	};

	private buildPersonPayload(): CreatePersonRequest {
		return {
			fullName: this.fullName.trim(),
			...(this.dateOfBirth.trim() ? { dateOfBirth: this.dateOfBirth.trim() } : {}),
			...(this.dateOfDeath.trim() ? { dateOfDeath: this.dateOfDeath.trim() } : {}),
			...(this.placeOfBirth.trim() ? { placeOfBirth: this.placeOfBirth.trim() } : {}),
			...(this.sex ? { sex: this.sex } : {}),
			...(this.alias.trim() ? { alias: this.alias.trim() } : {}),
			...(this.address.trim() ? { address: this.address.trim() } : {}),
			piiVisibility: this.piiVisibility
		};
	}

	private mapErrorToKey(err: unknown): { key: TranslationKey | null; message: string | null } {
		if (err instanceof BffClientError) {
			if (err.status === 403) {
				return { key: 'people.add.error.forbidden', message: err.message };
			}
			if (err.status === 409) {
				return { key: 'people.add.error.conflict', message: err.message };
			}
			if (err.status === 0 || err.status >= 500) {
				return { key: 'people.add.error.retryable', message: err.message };
			}
			return { key: null, message: err.message };
		}
		return { key: 'people.add.error.retryable', message: null };
	}

	// Main Save & Retry Pending Steps orchestration
	save = async (): Promise<boolean> => {
		if (this.saving || this.cleaningUp || !this.hasActiveFamily) {
			return false;
		}

		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
		this.bannerSuccessPersonName = null;
		this.bannerSuccessPersonId = null;
		this.cleanupFailures = [];
		if (this.photoStepStatus === 'failed') {
			this.photoErrorKey = null;
			this.photoErrorMessage = null;
		}

		if (!this.validateAll()) {
			return false;
		}

		this.saving = true;
		let anyStepFailed = false;

		try {
			// Step 1: Create main person (NEVER recreate on retry if createdMainPersonId already exists)
			if (this.createdMainPersonId === null) {
				this.mainPersonStepStatus = 'pending';
				try {
					const created = await this.api.createPerson(this.buildPersonPayload());
					this.createdMainPersonId = created.id;
					this.createdMainPersonUrlId = created.urlId ?? null;
					this.mainPersonStepStatus = 'succeeded';
				} catch (err) {
					this.mainPersonStepStatus = 'failed';
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return false;
					}
					if (err instanceof BffClientError && err.status === 400) {
						this.apiFieldErrors = err.fieldErrors;
					}
					const mapped = this.mapErrorToKey(err);
					this.bannerErrorKey = mapped.key;
					this.bannerErrorMessage = mapped.message;
					this.hasPartialFailure = this.hasCreatedRecords;
					return false;
				}
			}

			const newPersonId = this.createdMainPersonId;

			// Step 2: Upload photo if selected and not yet uploaded
			if (this.photoFile !== null && this.uploadedPhotoId === null && this.canUploadPhoto) {
				this.photoStepStatus = 'pending';
				this.photoErrorKey = null;
				this.photoErrorMessage = null;
				try {
					const uploaded = await this.api.uploadPersonPhoto(newPersonId, this.photoFile);
					this.uploadedPhotoId = uploaded.id;
					this.photoStepStatus = 'succeeded';
				} catch (err) {
					this.photoStepStatus = 'failed';
					anyStepFailed = true;
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return false;
					}
					const mapped = this.mapErrorToKey(err);
					this.photoErrorKey = mapped.key;
					this.photoErrorMessage = mapped.message;
				}
			}

			// Step 3: Create parent rows (skip empty & already-created; dedupe by person id)
			const seenParentIds = createNumberSet();
			for (let i = 0; i < this.parentRows.length; i++) {
				const row = this.parentRows[i];
				if (!row.selectedPerson) continue;
				const parentId = row.selectedPerson.id;
				if (seenParentIds.has(parentId)) continue;
				seenParentIds.add(parentId);
				if (row.createdRelationshipId !== null) continue;

				this.parentRows[i] = { ...row, stepStatus: 'pending', errorKey: null, errorMessage: null };
				try {
					const rel = await this.api.createParentChild({ parentId, childId: newPersonId });
					this.parentRows[i] = {
						...this.parentRows[i],
						createdRelationshipId: rel.id,
						stepStatus: 'succeeded',
						errorKey: null,
						errorMessage: null
					};
				} catch (err) {
					anyStepFailed = true;
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return false;
					}
					const mapped = this.mapErrorToKey(err);
					this.parentRows[i] = {
						...this.parentRows[i],
						stepStatus: 'failed',
						errorKey: mapped.key,
						errorMessage: mapped.message
					};
				}
			}

			// Step 4: Create child rows
			const seenChildIds = createNumberSet();
			for (let i = 0; i < this.childRows.length; i++) {
				const row = this.childRows[i];
				if (!row.selectedPerson) continue;
				const childId = row.selectedPerson.id;
				if (seenChildIds.has(childId)) continue;
				seenChildIds.add(childId);
				if (row.createdRelationshipId !== null) continue;

				this.childRows[i] = { ...row, stepStatus: 'pending', errorKey: null, errorMessage: null };
				try {
					const rel = await this.api.createParentChild({ parentId: newPersonId, childId });
					this.childRows[i] = {
						...this.childRows[i],
						createdRelationshipId: rel.id,
						stepStatus: 'succeeded',
						errorKey: null,
						errorMessage: null
					};
				} catch (err) {
					anyStepFailed = true;
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return false;
					}
					const mapped = this.mapErrorToKey(err);
					this.childRows[i] = {
						...this.childRows[i],
						stepStatus: 'failed',
						errorKey: mapped.key,
						errorMessage: mapped.message
					};
				}
			}

			// Step 5: Create partnership rows
			const seenPartnerIds = createNumberSet();
			for (let i = 0; i < this.partnershipRows.length; i++) {
				const row = this.partnershipRows[i];
				if (!row.selectedPerson) continue;
				const partnerId = row.selectedPerson.id;
				if (seenPartnerIds.has(partnerId)) continue;
				seenPartnerIds.add(partnerId);
				if (row.createdRelationshipId !== null) continue;

				this.partnershipRows[i] = {
					...row,
					stepStatus: 'pending',
					errorKey: null,
					errorMessage: null,
					fieldErrors: {}
				};
				try {
					const rel = await this.api.createPartnership({
						personAId: newPersonId,
						personBId: partnerId,
						status: row.status,
						...(row.startDate.trim() ? { startDate: row.startDate.trim() } : {}),
						...(row.endDate.trim() ? { endDate: row.endDate.trim() } : {})
					});
					this.partnershipRows[i] = {
						...this.partnershipRows[i],
						createdRelationshipId: rel.id,
						stepStatus: 'succeeded',
						errorKey: null,
						errorMessage: null,
						fieldErrors: {}
					};
				} catch (err) {
					anyStepFailed = true;
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return false;
					}
					const mapped = this.mapErrorToKey(err);
					this.partnershipRows[i] = {
						...this.partnershipRows[i],
						stepStatus: 'failed',
						errorKey: mapped.key,
						errorMessage: mapped.message,
						fieldErrors: err instanceof BffClientError ? err.fieldErrors : {}
					};
				}
			}

			if (anyStepFailed) {
				this.hasPartialFailure = true;
				return false;
			}

			const savedName = this.fullName.trim();
			const savedPersonUrlId = this.createdMainPersonUrlId;
			this.resetForm();
			this.bannerSuccessPersonName = savedName;
			this.bannerSuccessPersonId = savedPersonUrlId;
			return true;
		} finally {
			this.saving = false;
		}
	};

	// Discard created records (reverse-safe order, best-effort, keeps form state)
	openDiscardModal = (): void => {
		if (this.saving || this.cleaningUp) return;
		this.discardModalOpen = true;
	};

	closeDiscardModal = (): void => {
		if (this.cleaningUp) return;
		this.discardModalOpen = false;
	};

	discardCreatedRecords = async (): Promise<string[]> => {
		if (this.cleaningUp || this.saving) {
			return [];
		}

		this.cleaningUp = true;
		const failures: string[] = [];

		try {
			// 1. Delete created partnerships
			for (let i = 0; i < this.partnershipRows.length; i++) {
				const row = this.partnershipRows[i];
				if (row.createdRelationshipId === null) continue;
				const relId = row.createdRelationshipId;
				try {
					await this.api.deletePartnership(relId);
					this.partnershipRows[i] = {
						...row,
						createdRelationshipId: null,
						stepStatus: 'idle',
						errorKey: null,
						errorMessage: null
					};
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					failures.push(`Partnership #${relId}`);
				}
			}

			// 2. Delete created parent-child relationships (children then parents)
			for (let i = 0; i < this.childRows.length; i++) {
				const row = this.childRows[i];
				if (row.createdRelationshipId === null) continue;
				const relId = row.createdRelationshipId;
				try {
					await this.api.deleteParentChild(relId);
					this.childRows[i] = {
						...row,
						createdRelationshipId: null,
						stepStatus: 'idle',
						errorKey: null,
						errorMessage: null
					};
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					failures.push(`Child relationship #${relId}`);
				}
			}

			for (let i = 0; i < this.parentRows.length; i++) {
				const row = this.parentRows[i];
				if (row.createdRelationshipId === null) continue;
				const relId = row.createdRelationshipId;
				try {
					await this.api.deleteParentChild(relId);
					this.parentRows[i] = {
						...row,
						createdRelationshipId: null,
						stepStatus: 'idle',
						errorKey: null,
						errorMessage: null
					};
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					failures.push(`Parent relationship #${relId}`);
				}
			}

			// 3. Delete uploaded photo
			if (this.createdMainPersonId !== null && this.uploadedPhotoId !== null) {
				const personId = this.createdMainPersonId;
				const photoId = this.uploadedPhotoId;
				try {
					await this.api.deletePersonPhoto(personId, photoId);
					this.uploadedPhotoId = null;
					this.photoStepStatus = 'idle';
					this.photoErrorKey = null;
					this.photoErrorMessage = null;
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					failures.push(`Photo #${photoId}`);
				}
			}

			// 4. Delete main person
			if (this.createdMainPersonId !== null) {
				const personId = this.createdMainPersonId;
				try {
					await this.api.deletePerson(personId);
					this.createdMainPersonId = null;
					this.createdMainPersonUrlId = null;
					this.mainPersonStepStatus = 'idle';
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					failures.push(`Person #${personId}`);
				}
			}

			// 5. Delete quick-added related persons
			const deletedQuickIds = createNumberSet();
			const remainingQuick: QuickAddedRecord[] = [];
			for (const record of this.quickAddedPersons) {
				try {
					await this.api.deletePerson(record.id);
					deletedQuickIds.add(record.id);
				} catch (err) {
					if (err instanceof BffClientError && err.status === 401) {
						this.onUnauthorized();
						return failures;
					}
					remainingQuick.push(record);
					failures.push(`${record.fullName} (#${record.id})`);
				}
			}
			this.quickAddedPersons = remainingQuick;

			// Clear references to deleted quick-added persons while keeping all other form inputs intact
			if (deletedQuickIds.size > 0) {
				this.parentRows = this.parentRows.map((r) =>
					r.selectedPerson && deletedQuickIds.has(r.selectedPerson.id)
						? { ...r, selectedPerson: null, stepStatus: 'idle', errorKey: null, errorMessage: null }
						: r
				);
				this.childRows = this.childRows.map((r) =>
					r.selectedPerson && deletedQuickIds.has(r.selectedPerson.id)
						? { ...r, selectedPerson: null, stepStatus: 'idle', errorKey: null, errorMessage: null }
						: r
				);
				this.partnershipRows = this.partnershipRows.map((r) =>
					r.selectedPerson && deletedQuickIds.has(r.selectedPerson.id)
						? { ...r, selectedPerson: null, stepStatus: 'idle', errorKey: null, errorMessage: null }
						: r
				);
			}

			this.cleanupFailures = failures;
			this.hasPartialFailure = this.hasCreatedRecords;
			this.discardModalOpen = false;
			return failures;
		} finally {
			this.cleaningUp = false;
		}
	};

	// Cancel flow
	requestCancel = (): void => {
		if (this.saving || this.cleaningUp) return;
		if (this.hasCreatedRecords) {
			this.cancelCleanupModalOpen = true;
			return;
		}
		this.resetForm();
		this.onNavigateAway();
	};

	closeCancelCleanupModal = (): void => {
		if (this.cleaningUp) return;
		this.cancelCleanupModalOpen = false;
	};

	confirmCancelWithCleanup = async (): Promise<void> => {
		const failures = await this.discardCreatedRecords();
		this.cancelCleanupModalOpen = false;
		if (failures.length === 0) {
			this.resetForm();
			this.onNavigateAway();
		}
	};

	confirmCancelKeepRecords = (): void => {
		this.cancelCleanupModalOpen = false;
		this.resetForm();
		this.onNavigateAway();
	};

	resetForm = (): void => {
		this.fullName = '';
		this.dateOfBirth = '';
		this.dateOfDeath = '';
		this.placeOfBirth = '';
		this.sex = '';
		this.alias = '';
		this.address = '';
		this.piiVisibility = 'MASKED';
		this.fieldErrorKeys = {};
		this.apiFieldErrors = {};
		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
		this.duplicateMatches = [];
		this.duplicateWarningDismissed = false;
		this.lastCheckedFullName = '';

		this.photoFile = null;
		this.photoPreviewDataUrl = null;
		this.photoErrorKey = null;
		this.photoErrorMessage = null;
		this.photoStepStatus = 'idle';
		this.uploadedPhotoId = null;

		this.createdMainPersonId = null;
		this.createdMainPersonUrlId = null;
		this.mainPersonStepStatus = 'idle';
		this.quickAddedPersons = [];
		this.hasPartialFailure = false;
		this.cleanupFailures = [];
		this.discardModalOpen = false;
		this.cancelCleanupModalOpen = false;
		this.quickAddTarget = null;

		this.initDefaultRows();
	};
}
