import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ProjectedPersonSummary } from '#lib/types/people.js';
import { BffClientError, createPeopleBffClient, type PeopleBffClient } from '../add/people-api.js';
import { mergeAndDedupePersonResults } from '../add/validation.js';

const POSITIVE_INT_PATTERN = /^\d+$/;

export interface SearchPersonStateOptions {
	api?: PeopleBffClient;
	hasActiveFamily?: boolean | (() => boolean);
	canAddPerson?: boolean | (() => boolean);
	onUnauthorized?: () => void;
	onOpenPerson?: (personUrlId: string) => void;
	onOpenTree?: (personUrlId: string) => void;
	onAddPerson?: () => void;
}

export class SearchPersonState {
	private readonly api: PeopleBffClient;
	private readonly hasActiveFamilyGetter: () => boolean;
	private readonly canAddPersonGetter: () => boolean;
	private readonly onUnauthorized: () => void;
	private readonly onOpenPerson: (personUrlId: string) => void;
	private readonly onOpenTree: (personUrlId: string) => void;
	private readonly onAddPerson: () => void;

	query = $state('');
	searching = $state(false);
	hasSearched = $state(false);
	matchedById = $state(false);
	results = $state<ProjectedPersonSummary[]>([]);
	validationErrorKey = $state<TranslationKey | null>(null);
	errorKey = $state<TranslationKey | null>(null);
	errorMessage = $state<string | null>(null);

	constructor(options: SearchPersonStateOptions = {}) {
		this.api = options.api ?? createPeopleBffClient();
		const hasFamilyOpt = options.hasActiveFamily ?? true;
		const canAddOpt = options.canAddPerson ?? true;
		this.hasActiveFamilyGetter =
			typeof hasFamilyOpt === 'function' ? hasFamilyOpt : () => hasFamilyOpt;
		this.canAddPersonGetter = typeof canAddOpt === 'function' ? canAddOpt : () => canAddOpt;
		this.onUnauthorized = options.onUnauthorized ?? (() => {});
		this.onOpenPerson = options.onOpenPerson ?? (() => {});
		this.onOpenTree = options.onOpenTree ?? (() => {});
		this.onAddPerson = options.onAddPerson ?? (() => {});
	}

	get hasActiveFamily(): boolean {
		return this.hasActiveFamilyGetter();
	}

	get canAddPerson(): boolean {
		return this.canAddPersonGetter();
	}

	get showNotFoundPrompt(): boolean {
		return (
			this.hasSearched &&
			!this.searching &&
			this.results.length === 0 &&
			this.errorKey === null &&
			this.errorMessage === null
		);
	}

	clear = (): void => {
		this.query = '';
		this.results = [];
		this.hasSearched = false;
		this.matchedById = false;
		this.validationErrorKey = null;
		this.errorKey = null;
		this.errorMessage = null;
	};

	openPerson = (person: ProjectedPersonSummary): void => {
		this.onOpenPerson(person.urlId ?? String(person.id));
	};

	openTree = (person: ProjectedPersonSummary): void => {
		this.onOpenTree(person.urlId ?? String(person.id));
	};

	goToAddPerson = (): void => {
		this.onAddPerson();
	};

	search = async (): Promise<void> => {
		if (this.searching || !this.hasActiveFamily) {
			return;
		}

		const trimmed = this.query.trim();
		const isNumericId = POSITIVE_INT_PATTERN.test(trimmed) && Number(trimmed) > 0;

		if (!isNumericId && trimmed.length < 2) {
			this.validationErrorKey = 'people.search.queryTooShort';
			return;
		}

		this.validationErrorKey = null;
		this.errorKey = null;
		this.errorMessage = null;
		this.matchedById = false;
		this.searching = true;

		try {
			// 1. Try ID first if query is a positive integer
			if (isNumericId && this.api.getPersonById) {
				const numericId = Number(trimmed);
				if (Number.isSafeInteger(numericId) && numericId > 0) {
					const byId = await this.api.getPersonById(numericId);
					if (byId) {
						this.results = [byId];
						this.matchedById = true;
						this.hasSearched = true;
						return;
					}
				}
			}

			// 2. Try fullName
			const fullNameHits = await this.api.searchPersons({ fullName: trimmed }, 20);
			let aliasHits: ProjectedPersonSummary[] = [];

			// 3. Fallback to alias if fullName returned no results
			if (fullNameHits.length === 0) {
				aliasHits = await this.api.searchPersons({ alias: trimmed }, 20);
			}

			this.results = mergeAndDedupePersonResults(fullNameHits, aliasHits);
			this.hasSearched = true;
		} catch (err) {
			if (err instanceof BffClientError) {
				if (err.status === 401) {
					this.onUnauthorized();
					return;
				}
				if (err.status === 403) {
					this.errorKey = 'people.add.error.forbidden';
					this.errorMessage = err.message;
					return;
				}
			}
			this.errorKey = 'people.add.error.searchFailed';
			this.errorMessage = null;
		} finally {
			this.searching = false;
		}
	};
}
