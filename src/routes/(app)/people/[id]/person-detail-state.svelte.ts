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
	ProjectedPersonSibling,
	ProjectedPersonSummary,
	RelationshipSuggestion,
	SiblingType
} from '#lib/types/people.js';
import type {
	PhotoMetadata,
	PhotoMetadataReader,
	QuickAddedRecord,
	QuickAddTarget,
	RelationshipRole
} from '../add/add-member-state.svelte.js';
import {
	BffClientError,
	createPeopleBffClient,
	isPendingApprovalResult,
	type PeopleBffClient
} from '../add/people-api.js';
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
	otherParent?: ProjectedPersonSummary | null;
	errorKey: TranslationKey | null;
	errorMessage: string | null;
}

export interface SiblingDisplayGroup {
	key: string;
	kind: 'FULL' | 'HALF';
	sharedParents: ProjectedPersonSummary[];
	otherParent: ProjectedPersonSummary | null;
	siblings: ProjectedPersonSibling[];
}

export interface ChildDisplayGroup {
	key: string;
	kind: 'PARTNER' | 'UNKNOWN' | 'UNSAVED';
	partner: ProjectedPersonSummary | null;
	partnershipStatus: PartnershipStatus | null;
	rows: EditableRelationshipRow[];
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
	siblings?: ProjectedPersonSibling[];
	suggestions?: RelationshipSuggestion[];
	canEdit?: boolean | (() => boolean);
	canUploadPhoto?: boolean | (() => boolean);
	canEditRelationships?: boolean | (() => boolean);
	hasActiveFamily?: boolean | (() => boolean);
	api?: PeopleBffClient;
	readPhotoMetadata?: PhotoMetadataReader;
	onUnauthorized?: () => void;
	onOpenRelatedPerson?: (personUrlId: string) => void;
	onParentsChanged?: (source: 'save' | 'suggestion') => Promise<void> | void;
	initialBannerSuccess?: boolean;
	initialSuggestionBannerKey?: TranslationKey | null;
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
	private readonly onOpenRelatedPerson: (personUrlId: string) => void;
	private readonly onParentsChanged: (source: 'save' | 'suggestion') => Promise<void> | void;
	private readonly nowProvider: () => Date;
	private readonly canEditGetter: () => boolean;
	private readonly canUploadPhotoGetter: () => boolean;
	private readonly canEditRelationshipsGetter: () => boolean;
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
	bannerPendingApproval = $state(false);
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
	siblings = $state<ProjectedPersonSibling[]>([]);

	// Relationship suggestions
	suggestions = $state<RelationshipSuggestion[]>([]);
	applyingSuggestionIds = $state<Record<string, boolean>>({});
	suggestionErrors = $state<Record<string, string>>({});
	suggestionErrorKeys = $state<Record<string, TranslationKey>>({});
	suggestionStatusOverrides = $state<Record<string, PartnershipStatus>>({});
	applyingAllSuggestions = $state(false);
	suggestionBannerKey = $state<TranslationKey | null>(null);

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
		this.onParentsChanged = options.onParentsChanged ?? (() => {});
		this.nowProvider = options.nowProvider ?? getCurrentDate;

		const canEditOpt = options.canEdit ?? true;
		const canUploadOpt = options.canUploadPhoto ?? true;
		const canEditRelOpt = options.canEditRelationships ?? canEditOpt;
		const hasFamilyOpt = options.hasActiveFamily ?? true;
		this.canEditGetter = typeof canEditOpt === 'function' ? canEditOpt : () => canEditOpt;
		this.canUploadPhotoGetter =
			typeof canUploadOpt === 'function' ? canUploadOpt : () => canUploadOpt;
		this.canEditRelationshipsGetter =
			typeof canEditRelOpt === 'function' ? canEditRelOpt : () => canEditRelOpt;
		this.hasActiveFamilyGetter =
			typeof hasFamilyOpt === 'function' ? hasFamilyOpt : () => hasFamilyOpt;

		this.initialPerson = { ...options.person };
		this.initialParents = options.parents.map((p) => ({ ...p, person: { ...p.person } }));
		this.initialChildren = options.children.map((c) => ({
			...c,
			person: { ...c.person },
			otherParent: c.otherParent ? { ...c.otherParent } : null
		}));
		this.initialPartnerships = options.partnerships.map((p) => ({
			...p,
			person: { ...p.person }
		}));
		this.siblings = (options.siblings ?? []).map((s) => {
			const sharedParent = s.sharedParent ? { ...s.sharedParent } : null;
			const otherParent = s.otherParent ? { ...s.otherParent } : null;
			let siblingType: SiblingType = s.siblingType ?? 'FULL';
			if (!s.siblingType && s.isHalfSibling) {
				if (sharedParent?.sex === 'M') siblingType = 'PATERNAL_HALF';
				else if (sharedParent?.sex === 'F') siblingType = 'MATERNAL_HALF';
				else siblingType = 'HALF';
			}
			return {
				person: { ...s.person },
				sharedParentIds: [...s.sharedParentIds],
				isHalfSibling: s.isHalfSibling,
				siblingType,
				sharedParent,
				otherParent
			};
		});
		this.suggestions = (options.suggestions ?? []).map((s) => ({
			...s,
			sourcePerson: { ...s.sourcePerson },
			targetPerson: { ...s.targetPerson },
			reasonContextNames: [...s.reasonContextNames]
		}));

		this.hydrateFromInitial();
		if (options.initialBannerSuccess) {
			this.bannerSuccess = true;
		}
		if (options.initialSuggestionBannerKey) {
			this.suggestionBannerKey = options.initialSuggestionBannerKey;
		}
	}

	private nextRowId(prefix: string): string {
		this.rowCounter += 1;
		return `${this.personId}-${prefix}-${this.rowCounter}`;
	}

	get canEdit(): boolean {
		return this.canEditGetter();
	}

	get canUploadPhoto(): boolean {
		return this.canUploadPhotoGetter();
	}

	get canEditRelationships(): boolean {
		return this.canEditRelationshipsGetter();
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

	get isParentsDirty(): boolean {
		const initialParentIds = this.initialParents.map((p) => p.person.id).sort((a, b) => a - b);
		const currentParentIds = this.parentRows
			.filter((r) => r.selectedPerson !== null)
			.map((r) => r.selectedPerson!.id)
			.sort((a, b) => a - b);
		return (
			initialParentIds.length !== currentParentIds.length ||
			initialParentIds.some((id, idx) => id !== currentParentIds[idx])
		);
	}

	get isChildrenDirty(): boolean {
		const initialChildIds = this.initialChildren.map((c) => c.person.id).sort((a, b) => a - b);
		const currentChildIds = this.childRows
			.filter((r) => r.selectedPerson !== null)
			.map((r) => r.selectedPerson!.id)
			.sort((a, b) => a - b);
		return (
			initialChildIds.length !== currentChildIds.length ||
			initialChildIds.some((id, idx) => id !== currentChildIds[idx])
		);
	}

	get hasHalfSiblings(): boolean {
		return this.siblings.some((s) => s.isHalfSibling);
	}

	get siblingGroups(): SiblingDisplayGroup[] {
		if (!this.hasHalfSiblings) {
			return [];
		}

		const groups: SiblingDisplayGroup[] = [];
		const fullSiblings = this.siblings.filter((s) => !s.isHalfSibling);
		if (fullSiblings.length > 0) {
			groups.push({
				key: 'full',
				kind: 'FULL',
				sharedParents: this.initialParents.map((p) => p.person),
				otherParent: null,
				siblings: fullSiblings
			});
		}

		const parentById = createNumberMap<ProjectedPersonSummary>(
			this.initialParents.map((p) => [p.person.id, p.person] as const)
		);
		const halfGroupMap: Record<string, SiblingDisplayGroup> = {};

		for (const sibling of this.siblings) {
			if (!sibling.isHalfSibling) continue;
			const sharedParent =
				sibling.sharedParent ??
				(sibling.sharedParentIds.length === 1
					? (parentById.get(sibling.sharedParentIds[0]) ?? null)
					: null);
			const otherParent = sibling.otherParent ?? null;
			const key = `half:${sharedParent?.id ?? 'unknown'}:${otherParent?.id ?? 'unknown'}`;

			let group = halfGroupMap[key];
			if (!group) {
				group = {
					key,
					kind: 'HALF',
					sharedParents: sharedParent ? [sharedParent] : [],
					otherParent,
					siblings: []
				};
				halfGroupMap[key] = group;
			}
			group.siblings.push(sibling);
		}

		const sexOrder = (sex: PersonSex | null | undefined): number => {
			if (sex === 'M') return 0;
			if (sex === 'F') return 1;
			return 2;
		};

		const sortedHalfGroups = Object.values(halfGroupMap).sort((a, b) => {
			const aSex = sexOrder(a.sharedParents[0]?.sex);
			const bSex = sexOrder(b.sharedParents[0]?.sex);
			if (aSex !== bSex) return aSex - bSex;

			const aHasOther = a.otherParent !== null ? 0 : 1;
			const bHasOther = b.otherParent !== null ? 0 : 1;
			if (aHasOther !== bHasOther) return aHasOther - bHasOther;

			const aName = a.otherParent?.fullName ?? '';
			const bName = b.otherParent?.fullName ?? '';
			const byName = aName.localeCompare(bName);
			if (byName !== 0) return byName;
			return (a.otherParent?.id ?? 0) - (b.otherParent?.id ?? 0);
		});

		return [...groups, ...sortedHalfGroups];
	}

	get shouldGroupChildrenBySpouse(): boolean {
		if (this.childRows.length === 0) return false;

		const partnerCount = this.partnershipRows.filter((r) => r.selectedPerson !== null).length;
		if (partnerCount > 1) return true;

		const distinctCoParentKeys: Record<string, true> = {};
		for (const row of this.childRows) {
			if (row.existingRelationshipId === null && !row.otherParent) continue;
			distinctCoParentKeys[row.otherParent ? `partner:${row.otherParent.id}` : 'unknown'] = true;
		}
		return Object.keys(distinctCoParentKeys).length > 1;
	}

	get childGroups(): ChildDisplayGroup[] {
		if (!this.shouldGroupChildrenBySpouse) {
			return [];
		}

		const partnerOrder = createNumberMap<number>();
		const partnerStatusById = createNumberMap<PartnershipStatus>();
		let orderIndex = 0;
		for (const row of this.partnershipRows) {
			if (!row.selectedPerson) continue;
			if (!partnerOrder.has(row.selectedPerson.id)) {
				partnerOrder.set(row.selectedPerson.id, orderIndex);
				orderIndex += 1;
			}
			partnerStatusById.set(row.selectedPerson.id, row.status);
		}

		const partnerGroupMap = createNumberMap<ChildDisplayGroup>();
		const unknownRows: EditableRelationshipRow[] = [];
		const unsavedRows: EditableRelationshipRow[] = [];

		for (const row of this.childRows) {
			if (row.existingRelationshipId === null && !row.otherParent) {
				unsavedRows.push(row);
			} else if (row.otherParent) {
				const partnerId = row.otherParent.id;
				let group = partnerGroupMap.get(partnerId);
				if (!group) {
					group = {
						key: `partner:${partnerId}`,
						kind: 'PARTNER',
						partner: row.otherParent,
						partnershipStatus: partnerStatusById.get(partnerId) ?? null,
						rows: []
					};
					partnerGroupMap.set(partnerId, group);
				}
				group.rows.push(row);
			} else {
				unknownRows.push(row);
			}
		}

		const sortedPartnerGroups = [...partnerGroupMap.values()].sort((a, b) => {
			const aIdx = a.partner
				? (partnerOrder.get(a.partner.id) ?? Number.MAX_SAFE_INTEGER)
				: Number.MAX_SAFE_INTEGER;
			const bIdx = b.partner
				? (partnerOrder.get(b.partner.id) ?? Number.MAX_SAFE_INTEGER)
				: Number.MAX_SAFE_INTEGER;
			if (aIdx !== bIdx) return aIdx - bIdx;
			const aName = a.partner?.fullName ?? '';
			const bName = b.partner?.fullName ?? '';
			const byName = aName.localeCompare(bName);
			if (byName !== 0) return byName;
			return (a.partner?.id ?? 0) - (b.partner?.id ?? 0);
		});

		const result: ChildDisplayGroup[] = [...sortedPartnerGroups];
		if (unknownRows.length > 0) {
			result.push({
				key: 'unknown',
				kind: 'UNKNOWN',
				partner: null,
				partnershipStatus: null,
				rows: unknownRows
			});
		}
		if (unsavedRows.length > 0) {
			result.push({
				key: 'unsaved',
				kind: 'UNSAVED',
				partner: null,
				partnershipStatus: null,
				rows: unsavedRows
			});
		}
		return result;
	}

	get isRelationshipsDirty(): boolean {
		// Compare parents
		if (this.isParentsDirty) {
			return true;
		}

		// Compare children
		if (this.isChildrenDirty) {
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
			otherParent: c.otherParent ? { ...c.otherParent } : null,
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

	openRelatedPerson = (person: ProjectedPersonSummary): void => {
		this.onOpenRelatedPerson(person.urlId ?? String(person.id));
	};

	dismissSuccessBanner = (): void => {
		this.bannerSuccess = false;
		this.bannerPendingApproval = false;
	};

	dismissErrorBanner = (): void => {
		this.bannerErrorKey = null;
		this.bannerErrorMessage = null;
	};

	dismissSuggestionBanner = (): void => {
		this.suggestionBannerKey = null;
	};

	setSuggestionPartnershipStatus = (suggestionId: string, status: PartnershipStatus): void => {
		this.suggestionStatusOverrides = {
			...this.suggestionStatusOverrides,
			[suggestionId]: status
		};
	};

	getSuggestionPartnershipStatus(suggestion: RelationshipSuggestion): PartnershipStatus {
		return this.suggestionStatusOverrides[suggestion.id] ?? suggestion.suggestedStatus ?? 'SPOUSE';
	}

	dismissSuggestion = (suggestionId: string): void => {
		if (this.applyingSuggestionIds[suggestionId]) return;
		this.suggestions = this.suggestions.filter((s) => s.id !== suggestionId);
		const nextErrors = { ...this.suggestionErrors };
		delete nextErrors[suggestionId];
		this.suggestionErrors = nextErrors;
		const nextErrorKeys = { ...this.suggestionErrorKeys };
		delete nextErrorKeys[suggestionId];
		this.suggestionErrorKeys = nextErrorKeys;
	};

	dismissAllSuggestions = (): void => {
		if (this.applyingAllSuggestions) return;
		this.suggestions = [];
		this.suggestionErrors = {};
		this.suggestionErrorKeys = {};
	};

	private removeSuggestionById(suggestionId: string): void {
		this.suggestions = this.suggestions.filter((s) => s.id !== suggestionId);
		const nextErrors = { ...this.suggestionErrors };
		delete nextErrors[suggestionId];
		this.suggestionErrors = nextErrors;
		const nextErrorKeys = { ...this.suggestionErrorKeys };
		delete nextErrorKeys[suggestionId];
		this.suggestionErrorKeys = nextErrorKeys;
	}

	private removeCompetingParentSuggestions(childId: number): void {
		const competingIds = this.suggestions
			.filter(
				(s) => (s.kind === 'ADD_PARENT' || s.kind === 'ADD_CHILD') && s.targetPerson.id === childId
			)
			.map((s) => s.id);
		for (const id of competingIds) {
			this.removeSuggestionById(id);
		}
	}

	private getAmbiguousParentChildIds(): Set<number> {
		const counts = createNumberMap<number>();
		for (const s of this.suggestions) {
			if (s.kind === 'ADD_PARENT' || s.kind === 'ADD_CHILD') {
				counts.set(s.targetPerson.id, (counts.get(s.targetPerson.id) ?? 0) + 1);
			}
		}
		const ambiguous = createNumberSet();
		for (const [childId, count] of counts) {
			if (count > 1) ambiguous.add(childId);
		}
		return ambiguous;
	}

	get unambiguousSuggestionCount(): number {
		const ambiguous = this.getAmbiguousParentChildIds();
		let count = 0;
		for (const s of this.suggestions) {
			if ((s.kind === 'ADD_PARENT' || s.kind === 'ADD_CHILD') && ambiguous.has(s.targetPerson.id)) {
				continue;
			}
			count += 1;
		}
		return count;
	}

	private pruneSatisfiedSuggestions(): void {
		const parentIds = createNumberSet();
		for (const p of this.initialParents) parentIds.add(p.person.id);
		const childIds = createNumberSet();
		for (const c of this.initialChildren) childIds.add(c.person.id);
		const partnerIds = createNumberSet();
		for (const p of this.initialPartnerships) partnerIds.add(p.person.id);

		this.suggestions = this.suggestions.filter((s) => {
			if (s.scope !== 'DIRECT') return true;
			if (s.kind === 'ADD_PARENT') {
				if (parentIds.size >= 2 && s.targetPerson.id === this.personId) return false;
				return !parentIds.has(s.sourcePerson.id);
			}
			if (s.kind === 'ADD_CHILD') return !childIds.has(s.targetPerson.id);
			const otherId = s.sourcePerson.id === this.personId ? s.targetPerson.id : s.sourcePerson.id;
			return !partnerIds.has(otherId);
		});
	}

	acceptSuggestion = async (
		suggestionId: string,
		statusOverride?: PartnershipStatus,
		options: { skipParentRefresh?: boolean } = {}
	): Promise<boolean> => {
		if (!this.canEditRelationships || !this.hasActiveFamily) return false;
		if (this.applyingSuggestionIds[suggestionId]) return false;

		const suggestion = this.suggestions.find((s) => s.id === suggestionId);
		if (!suggestion) return false;

		this.applyingSuggestionIds = { ...this.applyingSuggestionIds, [suggestionId]: true };
		const clearedErrors = { ...this.suggestionErrors };
		delete clearedErrors[suggestionId];
		this.suggestionErrors = clearedErrors;
		const clearedErrorKeys = { ...this.suggestionErrorKeys };
		delete clearedErrorKeys[suggestionId];
		this.suggestionErrorKeys = clearedErrorKeys;

		try {
			if (suggestion.kind === 'ADD_PARENT' || suggestion.kind === 'ADD_CHILD') {
				const created = await this.api.createParentChild({
					parentId: suggestion.sourcePerson.id,
					childId: suggestion.targetPerson.id
				});

				if (suggestion.scope === 'DIRECT') {
					if (suggestion.kind === 'ADD_PARENT' && suggestion.targetPerson.id === this.personId) {
						if (!this.initialParents.some((p) => p.person.id === suggestion.sourcePerson.id)) {
							const entry: ProjectedPersonParentChild = {
								relationshipId: created.id,
								person: { ...suggestion.sourcePerson }
							};
							this.initialParents = [...this.initialParents, entry];
							if (!this.parentRows.some((r) => r.selectedPerson?.id === entry.person.id)) {
								this.parentRows = [
									...this.parentRows,
									{
										rowId: this.nextRowId('parent'),
										existingRelationshipId: entry.relationshipId,
										selectedPerson: { ...entry.person },
										errorKey: null,
										errorMessage: null
									}
								];
							}
						}
					} else if (
						suggestion.kind === 'ADD_CHILD' &&
						suggestion.sourcePerson.id === this.personId
					) {
						if (!this.initialChildren.some((c) => c.person.id === suggestion.targetPerson.id)) {
							const entry: ProjectedPersonParentChild = {
								relationshipId: created.id,
								person: { ...suggestion.targetPerson }
							};
							this.initialChildren = [...this.initialChildren, entry];
							if (!this.childRows.some((r) => r.selectedPerson?.id === entry.person.id)) {
								this.childRows = [
									...this.childRows,
									{
										rowId: this.nextRowId('child'),
										existingRelationshipId: entry.relationshipId,
										selectedPerson: { ...entry.person },
										errorKey: null,
										errorMessage: null
									}
								];
							}
						}
					}
				}
			} else {
				const status = statusOverride ?? this.getSuggestionPartnershipStatus(suggestion);
				const created = await this.api.createPartnership({
					personAId: suggestion.sourcePerson.id,
					personBId: suggestion.targetPerson.id,
					status
				});

				if (suggestion.scope === 'DIRECT') {
					const partnerPerson =
						suggestion.sourcePerson.id === this.personId
							? suggestion.targetPerson
							: suggestion.sourcePerson;
					if (!this.initialPartnerships.some((p) => p.person.id === partnerPerson.id)) {
						const entry: ProjectedPersonPartnership = {
							relationshipId: created.id,
							person: { ...partnerPerson },
							status,
							startDate: created.startDate ?? '',
							endDate: created.endDate ?? ''
						};
						this.initialPartnerships = [...this.initialPartnerships, entry];
						if (!this.partnershipRows.some((r) => r.selectedPerson?.id === entry.person.id)) {
							this.partnershipRows = [
								...this.partnershipRows,
								{
									rowId: this.nextRowId('partnership'),
									existingRelationshipId: entry.relationshipId,
									selectedPerson: { ...entry.person },
									status: entry.status,
									startDate: entry.startDate,
									endDate: entry.endDate,
									errorKey: null,
									errorMessage: null,
									startDateErrorKey: null,
									endDateErrorKey: null,
									fieldErrors: {}
								}
							];
						}
					}
				}
			}

			this.removeSuggestionById(suggestionId);
			if (suggestion.kind === 'ADD_PARENT' || suggestion.kind === 'ADD_CHILD') {
				this.removeCompetingParentSuggestions(suggestion.targetPerson.id);
			}
			this.suggestionBannerKey = 'people.detail.suggestions.appliedSuccess';
			const addedDirectParent =
				suggestion.scope === 'DIRECT' &&
				suggestion.kind === 'ADD_PARENT' &&
				suggestion.targetPerson.id === this.personId;
			if (addedDirectParent && !options.skipParentRefresh) {
				await this.onParentsChanged('suggestion');
			}
			return true;
		} catch (err) {
			if (err instanceof BffClientError) {
				if (err.status === 401) {
					this.onUnauthorized();
					return false;
				}
				if (err.status === 409) {
					this.removeSuggestionById(suggestionId);
					this.suggestionBannerKey = 'people.detail.suggestions.alreadyExists';
					return true;
				}
				if (err.status === 403) {
					this.suggestionErrorKeys = {
						...this.suggestionErrorKeys,
						[suggestionId]: 'people.add.error.forbidden'
					};
					return false;
				}
				this.suggestionErrors = { ...this.suggestionErrors, [suggestionId]: err.message };
			} else {
				this.suggestionErrorKeys = {
					...this.suggestionErrorKeys,
					[suggestionId]: 'people.add.error.retryable'
				};
			}
			return false;
		} finally {
			const nextApplying = { ...this.applyingSuggestionIds };
			delete nextApplying[suggestionId];
			this.applyingSuggestionIds = nextApplying;
		}
	};

	acceptAllSuggestions = async (): Promise<void> => {
		if (!this.canEditRelationships || !this.hasActiveFamily || this.applyingAllSuggestions) return;
		const ambiguousChildIds = this.getAmbiguousParentChildIds();
		const ids = this.suggestions
			.filter(
				(s) =>
					!(
						(s.kind === 'ADD_PARENT' || s.kind === 'ADD_CHILD') &&
						ambiguousChildIds.has(s.targetPerson.id)
					)
			)
			.map((s) => s.id);
		if (ids.length === 0) return;

		this.applyingAllSuggestions = true;
		let addedAnyDirectParent = false;
		try {
			for (const id of ids) {
				const targetSuggestion = this.suggestions.find((s) => s.id === id);
				const ok = await this.acceptSuggestion(id, undefined, { skipParentRefresh: true });
				if (
					ok &&
					targetSuggestion?.scope === 'DIRECT' &&
					targetSuggestion.kind === 'ADD_PARENT' &&
					targetSuggestion.targetPerson.id === this.personId
				) {
					addedAnyDirectParent = true;
				}
				if (!ok && !this.suggestions.some((s) => s.id === id)) {
					break;
				}
			}
			if (addedAnyDirectParent) {
				await this.onParentsChanged('suggestion');
			}
		} finally {
			this.applyingAllSuggestions = false;
		}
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
			rows.map((r) => {
				if (r.rowId !== rowId) return r;
				const samePerson = Boolean(person && r.selectedPerson && person.id === r.selectedPerson.id);
				return {
					...r,
					selectedPerson: person,
					existingRelationshipId: samePerson ? r.existingRelationshipId : null,
					...(role === 'child' ? { otherParent: samePerson ? (r.otherParent ?? null) : null } : {}),
					errorKey: null,
					errorMessage: null
				};
			});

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
		this.bannerPendingApproval = false;

		if (!this.validateAll()) {
			return false;
		}

		this.saving = true;
		const parentsChanged = this.isParentsDirty;
		const childrenChanged = this.isChildrenDirty;
		let anyPendingApproval = false;
		let personFieldsApplied = false;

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
				const res = await this.api.updatePerson(this.personId, payload);
				if (isPendingApprovalResult(res)) {
					anyPendingApproval = true;
				} else {
					personFieldsApplied = true;
				}
			}

			// 2. Photo changes
			let nextPhotoId = this.existingPhotoId;
			if (this.photoFile !== null && this.canUploadPhoto) {
				const uploaded = await this.api.uploadPersonPhoto(this.personId, this.photoFile);
				if (isPendingApprovalResult(uploaded)) {
					anyPendingApproval = true;
				} else {
					nextPhotoId = uploaded.id;
					this.photoVersion += 1;
				}
			} else if (this.photoRemoved && this.existingPhotoId !== null && this.canUploadPhoto) {
				const res = await this.api.deletePersonPhoto(this.personId, this.existingPhotoId);
				if (isPendingApprovalResult(res)) {
					anyPendingApproval = true;
				} else {
					nextPhotoId = null;
				}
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
					const res = await this.api.deleteParentChild(init.relationshipId);
					if (isPendingApprovalResult(res)) {
						anyPendingApproval = true;
						nextParents.push(init);
					}
				} else {
					nextParents.push(init);
				}
			}

			const initialParentIdSet = createNumberSet();
			for (const init of this.initialParents) initialParentIdSet.add(init.person.id);

			for (const [parentId, row] of currentParentById) {
				if (!initialParentIdSet.has(parentId)) {
					const created = await this.api.createParentChild({ parentId, childId: this.personId });
					if (isPendingApprovalResult(created)) {
						anyPendingApproval = true;
					} else {
						nextParents.push({ relationshipId: created.id, person: row.selectedPerson! });
					}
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
					const res = await this.api.deleteParentChild(init.relationshipId);
					if (isPendingApprovalResult(res)) {
						anyPendingApproval = true;
						nextChildren.push(init);
					}
				} else {
					nextChildren.push(init);
				}
			}

			const initialChildIdSet = createNumberSet();
			for (const init of this.initialChildren) initialChildIdSet.add(init.person.id);

			for (const [childId, row] of currentChildById) {
				if (!initialChildIdSet.has(childId)) {
					const created = await this.api.createParentChild({ parentId: this.personId, childId });
					if (isPendingApprovalResult(created)) {
						anyPendingApproval = true;
					} else {
						nextChildren.push({ relationshipId: created.id, person: row.selectedPerson! });
					}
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
					const res = await this.api.deletePartnership(init.relationshipId);
					if (isPendingApprovalResult(res)) {
						anyPendingApproval = true;
						nextPartnerships.push(init);
					}
				} else {
					const changed =
						current.status !== init.status ||
						current.startDate.trim() !== init.startDate.trim() ||
						current.endDate.trim() !== init.endDate.trim();
					let partnershipUpdated = false;
					if (changed && this.api.updatePartnership) {
						const res = await this.api.updatePartnership(init.relationshipId, {
							status: current.status,
							...(current.startDate.trim() ? { startDate: current.startDate.trim() } : {}),
							...(current.endDate.trim() ? { endDate: current.endDate.trim() } : {})
						});
						if (isPendingApprovalResult(res)) {
							anyPendingApproval = true;
						} else {
							partnershipUpdated = true;
						}
					}
					nextPartnerships.push(
						changed && !partnershipUpdated
							? init
							: {
									relationshipId: init.relationshipId,
									person: init.person,
									status: current.status,
									startDate: current.startDate.trim(),
									endDate: current.endDate.trim()
								}
					);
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
					if (isPendingApprovalResult(created)) {
						anyPendingApproval = true;
					} else {
						nextPartnerships.push({
							relationshipId: created.id,
							person: row.selectedPerson!,
							status: row.status,
							startDate: row.startDate.trim(),
							endDate: row.endDate.trim()
						});
					}
				}
			}

			// Commit updated snapshots & exit edit mode
			if (personFieldsApplied) {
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
			} else if (nextPhotoId !== this.initialPerson.photoId) {
				this.initialPerson = {
					...this.initialPerson,
					photoId: nextPhotoId
				};
			}
			this.initialParents = nextParents;
			this.initialChildren = nextChildren;
			this.initialPartnerships = nextPartnerships;
			this.quickAddedPersons = [];
			this.hydrateFromInitial();
			this.pruneSatisfiedSuggestions();
			this.editMode = false;
			if (anyPendingApproval) {
				this.bannerPendingApproval = true;
			} else {
				this.bannerSuccess = true;
			}
			if ((parentsChanged || childrenChanged) && !anyPendingApproval) {
				await this.onParentsChanged('save');
			}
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
