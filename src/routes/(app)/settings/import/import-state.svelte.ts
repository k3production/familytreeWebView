import type { SubmitFunction } from '$app/forms';
import type { TranslationKey } from '#lib/i18n/messages.js';
import {
	DEFAULT_IMPORT_TYPE,
	IMPORT_TYPE_OPTIONS,
	type ImportTypeId,
	type ImportTypeOption,
	type ProjectedImportResult
} from './importTypes.js';

export type FamTreeFileTarget = 'gen' | 'dat' | 'nam';

function hasExpectedExtension(file: File | null, extension: '.gen' | '.dat' | '.nam'): boolean {
	return file !== null && file.size > 0 && file.name.toLowerCase().endsWith(extension);
}

export class ImportPageState {
	selectedImportType = $state<ImportTypeId>(DEFAULT_IMPORT_TYPE);
	genFile = $state<File | null>(null);
	datFile = $state<File | null>(null);
	namFile = $state<File | null>(null);

	genInputEl = $state<HTMLInputElement | null>(null);
	datInputEl = $state<HTMLInputElement | null>(null);
	namInputEl = $state<HTMLInputElement | null>(null);

	submitting = $state(false);
	confirmModalOpen = $state(false);
	importResult = $state<ProjectedImportResult | null>(null);
	importErrorKey = $state<TranslationKey | null>(null);

	get activeImportOption(): ImportTypeOption {
		return (
			IMPORT_TYPE_OPTIONS.find((option) => option.id === this.selectedImportType) ??
			IMPORT_TYPE_OPTIONS[0]
		);
	}

	get genFileValid(): boolean {
		return hasExpectedExtension(this.genFile, '.gen');
	}

	get datFileValid(): boolean {
		return hasExpectedExtension(this.datFile, '.dat');
	}

	get namFileValid(): boolean {
		return hasExpectedExtension(this.namFile, '.nam');
	}

	get genFileInvalid(): boolean {
		return this.genFile !== null && !this.genFileValid;
	}

	get datFileInvalid(): boolean {
		return this.datFile !== null && !this.datFileValid;
	}

	get namFileInvalid(): boolean {
		return this.namFile !== null && !this.namFileValid;
	}

	canSubmit(hasActiveFamily: boolean): boolean {
		return (
			!this.submitting &&
			hasActiveFamily &&
			this.selectedImportType === 'famtree' &&
			this.genFileValid &&
			this.datFileValid &&
			this.namFileValid
		);
	}

	setFile = (target: FamTreeFileTarget, file: File | null): void => {
		this.importResult = null;
		this.importErrorKey = null;

		if (target === 'gen') {
			this.genFile = file;
		} else if (target === 'dat') {
			this.datFile = file;
		} else {
			this.namFile = file;
		}
	};

	clearFile = (target: FamTreeFileTarget): void => {
		if (target === 'gen') {
			this.genFile = null;
			if (this.genInputEl) {
				this.genInputEl.value = '';
			}
		} else if (target === 'dat') {
			this.datFile = null;
			if (this.datInputEl) {
				this.datInputEl.value = '';
			}
		} else {
			this.namFile = null;
			if (this.namInputEl) {
				this.namInputEl.value = '';
			}
		}
	};

	resetAllFiles = (): void => {
		this.clearFile('gen');
		this.clearFile('dat');
		this.clearFile('nam');
	};

	dismissResult = (): void => {
		this.importResult = null;
	};

	dismissError = (): void => {
		this.importErrorKey = null;
	};

	openConfirmModal = (hasActiveFamily: boolean): void => {
		if (!this.canSubmit(hasActiveFamily)) return;
		this.confirmModalOpen = true;
	};

	closeConfirmModal = (): void => {
		if (this.submitting) return;
		this.confirmModalOpen = false;
	};

	handleImportEnhance: SubmitFunction = () => {
		this.confirmModalOpen = false;
		this.submitting = true;
		this.importResult = null;
		this.importErrorKey = null;

		return async ({ result, update }) => {
			this.submitting = false;

			if (result.type === 'success') {
				const actionData = result.data as
					{ success?: boolean; result?: ProjectedImportResult } | undefined;
				this.importResult = actionData?.result ?? null;
				this.resetAllFiles();
				await update({ reset: false });
				return;
			}

			if (result.type === 'failure') {
				const actionData = result.data as { errorKey?: TranslationKey } | undefined;
				this.importErrorKey = actionData?.errorKey ?? 'import.error.failed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
}
