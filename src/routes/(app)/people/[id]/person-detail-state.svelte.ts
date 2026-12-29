import type { TranslationKey } from '#lib/i18n/messages.js';
import type {
	CreatePersonRequest,
	PartnershipStatus,
	PersonSex,
	PiiVisibility,
	UpdatePersonRequest
} from '#lib/types/api.js';
import type {
	ProjectedPersonDetail,
	ProjectedPersonParentChild,
	ProjectedPersonPartnership,
	ProjectedPersonSummary
} from '#lib/types/people.js';
import type {
	PhotoMetadata,
	PhotoMetadataReader,
	QuickAddedRecord,
	QuickAddTarget,
	RelationshipRole
} from '../add/add-member-state.svelte.js';
import { BffClientError, createPeopleBffClient, type PeopleBffClient } from '../add/people-api.js';
import {
	createNumberMap,
	createNumberSet,
	getCurrentDate,
	isDateRangeInvalid,
	mergeAndDedupePersonResults,
	validateFlexibleDate,
	validatePhotoDimensions,
	validatePhotoFileBasics
} from '../add/validation.js';

export interface EditableRelationshipRow {
	rowId: string;
	existingRelationshipId: number | null;
	selectedPerson: ProjectedPersonSummary | null;
	errorKey: TranslationKey | null;
	errorMessage: string | null;
}

export interface EditablePartnershipRow extends EditableRelationshipRow {
	status: PartnershipStatus;
	startDate: string;
	endDate: string;
	startDateErrorKey: TranslationKey | null;
	endDateErrorKey: TranslationKey | null;
	fieldErrors: Record<string, string>;
}

export interface PersonDetailStateOptions {
	person: ProjectedPersonDetail;
	parents: ProjectedPersonParentChild[];
	children: ProjectedPersonParentChild[];
	partnerships: ProjectedPersonPartnership[];
	canEdit?: boolean | (() => boolean);
	canUploadPhoto?: boolean | (() => boolean);
	hasActiveFamily?: boolean | (() => boolean);
	api?: PeopleBffClient;
	readPhotoMetadata?: PhotoMetadataReader;
	onUnauthorized?: () => void;
	onOpenRelatedPerson?: (personId: number) => void;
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

export class PersonDetailState {
	private readonly api: PeopleBffClient;
	private readonly readPhotoMetadata: PhotoMetadataReader;
	private readonly onUnauthorized: () => void;
	private readonly onOpenRelatedPerson: (personId: number) => void;
	private readonly nowProvider: () => Date;
	private readonly canEditGetter: () => boolean;
	private readonly canUploadPhotoGetter: () => boolean;
	private readonly hasActiveFamilyGetter: () => boolean;
	private rowCounter = 0;

	readonly personId: number;

	// Initial snapshots (updated after a successful save)
	private initialPerson = $state<ProjectedPersonDetail>({
		id: 0,
		fullName: '',
		dateOfBirth: '',
		dateOfDeath: '',
		placeOfBirth: '',
		sex: '',
		alias: '',
		address: '',
		piiVisibility: 'MASKED',
		photoId: null
	});
	private initialParents = $state<ProjectedPersonParentChild[]>([]);
	private initialChildren = $state<ProjectedPersonParentChild[]>([]);
	private initialPartnerships = $state<ProjectedPersonPartnership[]>([]);

	// Mode & status
	editMode = $state(false);
	saving = $state(false);
	bannerSuccess = $state(false);
	bannerErrorKey = $state<TranslationKey | null>(null);
	bannerErrorMessage = $state<string | null>(null);

	// Editable person fields
	fullName = $state('');
	dateOfBirth = $state('');
	dateOfDeath = $state('');
	placeOfBirth = $state('');
	sex = $state<'' | PersonSex>('');
	alias = $state('');
	address = $state('');
	piiVisibility = $state<PiiVisibility>('MASKED');

	fieldErrorKeys = $state<Record<string, TranslationKey>>({});
	apiFieldErrors = $state<Record<string, string>>({});

	// Photo state
	existingPhotoId = $state<number | null>(null);
	photoVersion = $state(0);
	photoRemoved = $state(false);
	photoFile = $state<File | null>(null);
	photoPreviewDataUrl = $state<string | null>(null);
	photoErrorKey = $state<TranslationKey | null>(null);
	photoErrorMessage = $state<string | null>(null);

	// Relationship rows
	parentRows = $state<EditableRelationshipRow[]>([]);
	childRows = $state<EditableRelationshipRow[]>([]);
	partnershipRows = $state<EditablePartnershipRow[]>([]);

	// Quick-add modal
	quickAddedPersons = $state<QuickAddedRecord[]>([]);
	quickAddTarget = $state<QuickAddTarget | null>(null);
	quickAddFullName = $state('');
	quickAddSex = $state<'' | PersonSex>('');
	quickAddDateOfBirth = $state('');
	quickAddSubmitting = $state(false);
	quickAddFieldErrorKeys = $state<Record<string, TranslationKey>>({});
	quickAddApiFieldErrors = $state<Record<string, string>>({});
	quickAddErrorMessage = $state<string | null>(null);

	constructor(options: PersonDetailStateOptions) {
		this.personId = options.person.id;
		this.api = options.api ?? createPeopleBffClient();
		this.readPhotoMetadata = options.readPhotoMetadata ?? defaultReadPhotoMetadata;
		this.onUnauthorized = options.onUnauthorized ?? (() => {});
		this.onOpenRelatedPerson = options.onOpenRelatedPerson ?? (() => {});
		this.nowProvider = options.nowProvider ?? getCurrentDate;

		const canEditOpt = options.canEdit ?? true;
		const canUploadOpt = options.canUploadPhoto ?? true;
		const hasFamilyOpt = options.hasActiveFamily ?? true;
		this.canEditGetter = typeof canEditOpt === 'function' ? canEditOpt : () => canEditOpt;
		this.canUploadPhotoGetter =
			typeof canUploadOpt === 'function' ? canUploadOpt : () => canUploadOpt;
		this.hasActiveFamilyGetter =
			typeof hasFamilyOpt === 'function' ? hasFamilyOpt : () => hasFamilyOpt;

		this.initialPerson = { ...options.person };
		this.initialParents = options.parents.map((p) => ({ ...p, person: { ...p.person } }));
		this.initialChildren = options.children.map((c) => ({ ...c, person: { ...c.person } }));
		this.initialPartnerships = options.partnerships.map((p) => ({
			...p,
			person: { ...p.person }
		}));

		this.hydrateFromInitial();
	}

	private nextRowId(prefix: string): string {
		this.rowCounter += 1;
		return `${prefix}-${this.rowCounter}`;
	}

	get canEdit(): boolean {
		return this.canEditGetter();
	}

	get canUploadPhoto(): boolean {
		return this.canUploadPhotoGetter();
	}

	get hasActiveFamily(): boolean {
		return this.hasActiveFamilyGetter();
	}

	get displayedPhotoSrc(): string | null {
		if (this.photoPreviewDataUrl) {
			return this.photoPreviewDataUrl;
		}
		if (this.photoRemoved || this.existingPhotoId === null) {
			return null;
		}
		return `/people/api/persons/${this.personId}/photos/${this.existingPhotoId}?v=${this.photoVersion}`;
	}

	get isPersonFieldsDirty(): boolean {
		return (
			this.fullName.trim() !== this.initialPerson.fullName.trim() ||
			this.dateOfBirth.trim() !== this.initialPerson.dateOfBirth.trim() ||
			this.dateOfDeath.trim() !== this.initialPerson.dateOfDeath.trim() ||
			this.placeOfBirth.trim() !== this.initialPerson.placeOfBirth.trim() ||
			this.sex !== this.initialPerson.sex ||
			this.alias.trim() !== this.initialPerson.alias.trim() ||
			this.address.trim() !== this.initialPerson.address.trim() ||
			this.piiVisibility !== this.initialPerson.piiVisibility
		);
	}

	get isPhotoDirty(): boolean {
		return this.photoFile !== null || (this.photoRemoved && this.initialPerson.photoId !== null);
	}

	get isRelationshipsDirty(): boolean {
		// Compare parents
		const initialParentIds = this.initialParents.map((p) => p.person.id).sort((a, b) => a - b);
		const currentParentIds = this.parentRows
			.filter((r) => r.selectedPerson !== null)
			.map((r) => r.selectedPerson!.id)
			.sort((a, b) => a - b);
		if (
			initialParentIds.length !== currentParentIds.length ||
			initialParentIds.some((id, idx) => id !== currentParentIds[idx])
		) {
			return true;
		}

		// Compare children
		const initialChildIds = this.initialChildren.map((c) => c.person.id).sort((a, b) => a - b);
		const currentChildIds = this.childRows
			.filter((r) => r.selectedPerson !== null)
			.map((r) => r.selectedPerson!.id)
			.sort((a, b) => a - b);
		if (
			initialChildIds.length !== currentChildIds.length ||
			initialChildIds.some((id, idx) => id !== currentChildIds[idx])
		) {
			return true;
		}

		// Compare partnerships
		const activePartnerships = this.partnershipRows.filter((r) => r.selectedPerson !== null);
		if (activePartnerships.length !== this.initialPartnerships.length) {
			return true;
		}
		for (const init of this.initialPartnerships) {
			const match = activePartnerships.find((r) => r.selectedPerson?.id === init.person.id);
			if (!match) {
				return true;
			}
			if (
				match.status !== init.status ||
				match.startDate.trim() !== init.startDate.trim() ||
				match.endDate.trim() !== init.endDate.trim()
			) {
				return true;
			}
		}

		return false;
	}

	get isDirty(): boolean {
		return this.isPersonFieldsDirty || this.isPhotoDirty || this.isRelationshipsDirty;
	}

	get canSave(): boolean {
		return (
			this.editMode &&
			!this.saving &&
			this.hasActiveFamily &&
			this.isDirty &&
			this.fullName.trim().length > 0
		);
	}

	private hydrateFromInitial(): void {
		this.fullName = this.initialPerson.fullName;
		this.dateOfBirth = this.initialPerson.dateOfBirth;
		this.dateOfDeath = this.initialPerson.dateOfDeath;
		this.placeOfBirth = this.initialPerson.placeOfBirth;
		this.sex = this.initialPerson.sex;
		this.alias = this.initialPerson.alias;
		this.address = this.initialPerson.address;
		this.piiVisibility = this.initialPerson.piiVisibility;

		this.existingPhotoId = this.initialPerson.photoId;
		this.photoRemoved = false;
		this.photoFile = null;
		this.photoPreviewDataUrl = null;
		this.photoErrorKey = null;
		this.photoErrorMessage = null;

		this.fieldErrorKeys = {};
		this.apiFieldErrors = {};
		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;

		this.parentRows = this.initialParents.map((p) => ({
			rowId: this.nextRowId('parent'),
			existingRelationshipId: p.relationshipId,
			selectedPerson: { ...p.person },
			errorKey: null,
			errorMessage: null
		}));

		this.childRows = this.initialChildren.map((c) => ({
			rowId: this.nextRowId('child'),
			existingRelationshipId: c.relationshipId,
			selectedPerson: { ...c.person },
			errorKey: null,
			errorMessage: null
		}));

		this.partnershipRows = this.initialPartnerships.map((p) => ({
			rowId: this.nextRowId('partnership'),
			existingRelationshipId: p.relationshipId,
			selectedPerson: { ...p.person },
			status: p.status,
			startDate: p.startDate,
			endDate: p.endDate,
			errorKey: null,
			errorMessage: null,
			startDateErrorKey: null,
			endDateErrorKey: null,
			fieldErrors: {}
		}));
	}

	toggleEditMode = (): void => {
		if (!this.canEdit || this.saving) return;
		if (this.editMode) {
			this.cancelEdit();
		} else {
			this.bannerSuccess = false;
			this.bannerErrorKey = null;
			this.bannerErrorMessage = null;
			this.editMode = true;
		}
	};

	cancelEdit = (): void => {
		if (this.saving) return;
		this.hydrateFromInitial();
		this.editMode = false;
	};

	openRelatedPerson = (relatedId: number): void => {
		this.onOpenRelatedPerson(relatedId);
	};

	dismissSuccessBanner = (): void => {
		this.bannerSuccess = false;
	};

	dismissErrorBanner = (): void => {
		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
	};

	isQuickAddedPerson(personId: number): boolean {
		return this.quickAddedPersons.some((p) => p.id === personId);
	}

	// Photo controls
	selectPhoto = async (file: File | null): Promise<void> => {
		this.photoErrorKey = null;
		this.photoErrorMessage = null;
		if (!file) return;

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
			this.photoRemoved = false;
		} catch {
			this.photoErrorKey = 'people.add.error.photoLoadFailed';
		}
	};

	removePhoto = (): void => {
		this.photoFile = null;
		this.photoPreviewDataUrl = null;
		this.photoErrorKey = null;
		this.photoErrorMessage = null;
		if (this.existingPhotoId !== null) {
			this.photoRemoved = true;
		}
	};

	// Relationship row management
	addRow = (role: RelationshipRole): void => {
		if (role === 'parent') {
			this.parentRows = [
				...this.parentRows,
				{
					rowId: this.nextRowId('parent'),
					existingRelationshipId: null,
					selectedPerson: null,
					errorKey: null,
					errorMessage: null
				}
			];
		} else if (role === 'child') {
			this.childRows = [
				...this.childRows,
				{
					rowId: this.nextRowId('child'),
					existingRelationshipId: null,
					selectedPerson: null,
					errorKey: null,
					errorMessage: null
				}
			];
		} else {
			this.partnershipRows = [
				...this.partnershipRows,
				{
					rowId: this.nextRowId('partnership'),
					existingRelationshipId: null,
					selectedPerson: null,
					status: 'SPOUSE',
					startDate: '',
					endDate: '',
					errorKey: null,
					errorMessage: null,
					startDateErrorKey: null,
					endDateErrorKey: null,
					fieldErrors: {}
				}
			];
		}
	};

	removeRow = (role: RelationshipRole, rowId: string): void => {
		if (role === 'parent') {
			this.parentRows = this.parentRows.filter((r) => r.rowId !== rowId);
		} else if (role === 'child') {
			this.childRows = this.childRows.filter((r) => r.rowId !== rowId);
		} else {
			this.partnershipRows = this.partnershipRows.filter((r) => r.rowId !== rowId);
		}
		this.validateRelationshipConflicts();
	};

	selectPersonForRow = (
		role: RelationshipRole,
		rowId: string,
		person: ProjectedPersonSummary | null
	): void => {
		const updateRow = <T extends EditableRelationshipRow>(rows: T[]): T[] =>
			rows.map((r) =>
				r.rowId === rowId
					? {
							...r,
							selectedPerson: person,
							existingRelationshipId:
								person && r.selectedPerson && person.id === r.selectedPerson.id
									? r.existingRelationshipId
									: null,
							errorKey: null,
							errorMessage: null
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
		patch: Partial<Pick<EditablePartnershipRow, 'status' | 'startDate' | 'endDate'>>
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

	getExcludedIdsForRow(role: RelationshipRole, rowId: string): ReadonlySet<number> {
		const excluded = createNumberSet();
		excluded.add(this.personId);

		if (role === 'parent') {
			for (const row of this.parentRows) {
				if (row.rowId !== rowId && row.selectedPerson) excluded.add(row.selectedPerson.id);
			}
			for (const row of this.childRows) {
				if (row.selectedPerson) excluded.add(row.selectedPerson.id);
			}
		} else if (role === 'child') {
			for (const row of this.childRows) {
				if (row.rowId !== rowId && row.selectedPerson) excluded.add(row.selectedPerson.id);
			}
			for (const row of this.parentRows) {
				if (row.selectedPerson) excluded.add(row.selectedPerson.id);
			}
		} else {
			for (const row of this.partnershipRows) {
				if (row.rowId !== rowId && row.selectedPerson) excluded.add(row.selectedPerson.id);
			}
		}

		return excluded;
	}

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
			return mergeAndDedupePersonResults(
				fullNameHits,
				aliasHits,
				this.getExcludedIdsForRow(role, rowId)
			);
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
		if (this.quickAddSubmitting) return;
		this.quickAddTarget = null;
		this.quickAddFieldErrorKeys = {};
		this.quickAddApiFieldErrors = {};
		this.quickAddErrorMessage = null;
	};

	submitQuickAdd = async (): Promise<boolean> => {
		if (this.quickAddSubmitting || !this.quickAddTarget) return false;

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
			if (dobErr) fieldErrorKeys.dateOfBirth = dobErr;
		}

		this.quickAddFieldErrorKeys = fieldErrorKeys;
		this.quickAddApiFieldErrors = {};
		this.quickAddErrorMessage = null;
		if (Object.keys(fieldErrorKeys).length > 0) return false;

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

	validateRelationshipConflicts = (): boolean => {
		let valid = true;

		const parents = this.parentRows.map((r) => ({ ...r, errorKey: null as TranslationKey | null }));
		const children = this.childRows.map((r) => ({ ...r, errorKey: null as TranslationKey | null }));
		const partnerships = this.partnershipRows.map((r) => ({
			...r,
			errorKey: null as TranslationKey | null
		}));

		const parentIds = createNumberSet();
		for (const row of parents) {
			if (!row.selectedPerson) continue;
			const id = row.selectedPerson.id;
			if (id === this.personId) {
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
			if (id === this.personId) {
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
			if (id === this.personId) {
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
		if (dobErr) fieldErrorKeys.dateOfBirth = dobErr;

		const dodErr = validateFlexibleDate(this.dateOfDeath, now);
		if (dodErr) fieldErrorKeys.dateOfDeath = dodErr;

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
			if (startErr || endErr) partnershipsValid = false;
			return { ...row, startDateErrorKey: startErr, endDateErrorKey: endErr, fieldErrors: {} };
		});

		const conflictsValid = this.validateRelationshipConflicts();
		const allValid =
			Object.keys(fieldErrorKeys).length === 0 &&
			partnershipsValid &&
			conflictsValid &&
			this.photoErrorKey === null;

		if (!allValid) {
			this.bannerErrorKey = 'people.add.error.fixValidation';
			this.bannerErrorMessage = null;
		}

		return allValid;
	};

	save = async (): Promise<boolean> => {
		if (!this.canSave) return false;

		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
		this.bannerSuccess = false;

		if (!this.validateAll()) {
			return false;
		}

		this.saving = true;

		try {
			// 1. Update person fields if changed
			if (this.isPersonFieldsDirty && this.api.updatePerson) {
				const payload: UpdatePersonRequest = {
					fullName: this.fullName.trim(),
					...(this.dateOfBirth.trim() ? { dateOfBirth: this.dateOfBirth.trim() } : {}),
					...(this.dateOfDeath.trim() ? { dateOfDeath: this.dateOfDeath.trim() } : {}),
					...(this.placeOfBirth.trim() ? { placeOfBirth: this.placeOfBirth.trim() } : {}),
					...(this.sex ? { sex: this.sex } : {}),
					...(this.alias.trim() ? { alias: this.alias.trim() } : {}),
					...(this.address.trim() ? { address: this.address.trim() } : {}),
					piiVisibility: this.piiVisibility
				};
				await this.api.updatePerson(this.personId, payload);
			}

			// 2. Photo changes
			let nextPhotoId = this.existingPhotoId;
			if (this.photoFile !== null && this.canUploadPhoto) {
				const uploaded = await this.api.uploadPersonPhoto(this.personId, this.photoFile);
				nextPhotoId = uploaded.id;
				this.photoVersion += 1;
			} else if (this.photoRemoved && this.existingPhotoId !== null && this.canUploadPhoto) {
				await this.api.deletePersonPhoto(this.personId, this.existingPhotoId);
				nextPhotoId = null;
			}

			// 3. Parents diff
			const nextParents: ProjectedPersonParentChild[] = [];
			const currentParentById = createNumberMap(
				this.parentRows
					.filter((r) => r.selectedPerson !== null)
					.map((r) => [r.selectedPerson!.id, r] as const)
			);

			for (const init of this.initialParents) {
				if (!currentParentById.has(init.person.id)) {
					await this.api.deleteParentChild(init.relationshipId);
				} else {
					nextParents.push(init);
				}
			}

			const initialParentIdSet = createNumberSet();
			for (const init of this.initialParents) initialParentIdSet.add(init.person.id);

			for (const [parentId, row] of currentParentById) {
				if (!initialParentIdSet.has(parentId)) {
					const created = await this.api.createParentChild({ parentId, childId: this.personId });
					nextParents.push({ relationshipId: created.id, person: row.selectedPerson! });
				}
			}

			// 4. Children diff
			const nextChildren: ProjectedPersonParentChild[] = [];
			const currentChildById = createNumberMap(
				this.childRows
					.filter((r) => r.selectedPerson !== null)
					.map((r) => [r.selectedPerson!.id, r] as const)
			);

			for (const init of this.initialChildren) {
				if (!currentChildById.has(init.person.id)) {
					await this.api.deleteParentChild(init.relationshipId);
				} else {
					nextChildren.push(init);
				}
			}

			const initialChildIdSet = createNumberSet();
			for (const init of this.initialChildren) initialChildIdSet.add(init.person.id);

			for (const [childId, row] of currentChildById) {
				if (!initialChildIdSet.has(childId)) {
					const created = await this.api.createParentChild({ parentId: this.personId, childId });
					nextChildren.push({ relationshipId: created.id, person: row.selectedPerson! });
				}
			}

			// 5. Partnerships diff
			const nextPartnerships: ProjectedPersonPartnership[] = [];
			const currentPartnerById = createNumberMap(
				this.partnershipRows
					.filter((r) => r.selectedPerson !== null)
					.map((r) => [r.selectedPerson!.id, r] as const)
			);

			for (const init of this.initialPartnerships) {
				const current = currentPartnerById.get(init.person.id);
				if (!current) {
					await this.api.deletePartnership(init.relationshipId);
				} else {
					const changed =
						current.status !== init.status ||
						current.startDate.trim() !== init.startDate.trim() ||
						current.endDate.trim() !== init.endDate.trim();
					if (changed && this.api.updatePartnership) {
						await this.api.updatePartnership(init.relationshipId, {
							status: current.status,
							...(current.startDate.trim() ? { startDate: current.startDate.trim() } : {}),
							...(current.endDate.trim() ? { endDate: current.endDate.trim() } : {})
						});
					}
					nextPartnerships.push({
						relationshipId: init.relationshipId,
						person: init.person,
						status: current.status,
						startDate: current.startDate.trim(),
						endDate: current.endDate.trim()
					});
				}
			}

			const initialPartnerIdSet = createNumberSet();
			for (const init of this.initialPartnerships) initialPartnerIdSet.add(init.person.id);

			for (const [partnerId, row] of currentPartnerById) {
				if (!initialPartnerIdSet.has(partnerId)) {
					const created = await this.api.createPartnership({
						personAId: this.personId,
						personBId: partnerId,
						status: row.status,
						...(row.startDate.trim() ? { startDate: row.startDate.trim() } : {}),
						...(row.endDate.trim() ? { endDate: row.endDate.trim() } : {})
					});
					nextPartnerships.push({
						relationshipId: created.id,
						person: row.selectedPerson!,
						status: row.status,
						startDate: row.startDate.trim(),
						endDate: row.endDate.trim()
					});
				}
			}

			// Commit updated snapshots & exit edit mode
			this.initialPerson = {
				id: this.personId,
				fullName: this.fullName.trim(),
				dateOfBirth: this.dateOfBirth.trim(),
				dateOfDeath: this.dateOfDeath.trim(),
				placeOfBirth: this.placeOfBirth.trim(),
				sex: this.sex,
				alias: this.alias.trim(),
				address: this.address.trim(),
				piiVisibility: this.piiVisibility,
				photoId: nextPhotoId
			};
			this.initialParents = nextParents;
			this.initialChildren = nextChildren;
			this.initialPartnerships = nextPartnerships;
			this.quickAddedPersons = [];
			this.hydrateFromInitial();
			this.editMode = false;
			this.bannerSuccess = true;
			return true;
		} catch (err) {
			if (err instanceof BffClientError) {
				if (err.status === 401) {
					this.onUnauthorized();
					return false;
				}
				if (err.status === 400) {
					this.apiFieldErrors = err.fieldErrors;
				}
				if (err.status === 403) {
					this.bannerErrorKey = 'people.add.error.forbidden';
					this.bannerErrorMessage = err.message;
					return false;
				}
				if (err.status === 409) {
					this.bannerErrorKey = 'people.add.error.conflict';
					this.bannerErrorMessage = err.message;
					return false;
				}
				this.bannerErrorMessage = err.message;
			} else {
				this.bannerErrorKey = 'people.add.error.retryable';
			}
			return false;
		} finally {
			this.saving = false;
		}
	};
}
