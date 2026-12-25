import type { TranslationKey } from '#lib/i18n/messages.js';

export type ImportTypeId = 'famtree';

export interface ImportTypeOption {
	id: ImportTypeId;
	labelKey: TranslationKey;
	descriptionKey: TranslationKey;
}

export const IMPORT_TYPE_OPTIONS: readonly ImportTypeOption[] = [
	{
		id: 'famtree',
		labelKey: 'import.type.famtree',
		descriptionKey: 'import.type.famtreeDescription'
	}
];

export const DEFAULT_IMPORT_TYPE: ImportTypeId = 'famtree';

export function isSupportedImportType(value: string): value is ImportTypeId {
	return IMPORT_TYPE_OPTIONS.some((option) => option.id === value);
}

export interface ProjectedImportResult {
	source: string;
	personsImported: number;
	parentChildRelationshipsImported: number;
	partnershipsImported: number;
	additionalFieldDefinitionsCreated: number;
	additionalFieldValuesImported: number;
	warnings: string[];
}
