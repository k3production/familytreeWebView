import type { SubmitFunction } from '$app/forms';
import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ProjectedFamily } from './+page.server.js';

export const MAX_NAME_LENGTH = 255;
export const MAX_DESCRIPTION_LENGTH = 1000;

export type ModalMode = 'closed' | 'add' | 'edit' | 'delete';

export class FamiliesState {
	modalMode = $state<ModalMode>('closed');
	submitting = $state(false);
	bannerSuccessKey = $state<TranslationKey | null>(null);
	modalErrorKey = $state<TranslationKey | null>(null);

	editingId = $state<number | null>(null);
	formName = $state('');
	formDescription = $state('');
	initialName = $state('');
	initialDescription = $state('');

	deleteTarget = $state<ProjectedFamily | null>(null);

	get trimmedNameLength(): number {
		return this.formName.trim().length;
	}

	get trimmedDescriptionLength(): number {
		return this.formDescription.trim().length;
	}

	get isNameValid(): boolean {
		return this.trimmedNameLength > 0 && this.trimmedNameLength <= MAX_NAME_LENGTH;
	}

	get isDescriptionValid(): boolean {
		return this.trimmedDescriptionLength <= MAX_DESCRIPTION_LENGTH;
	}

	get canSubmitAdd(): boolean {
		return this.isNameValid && this.isDescriptionValid;
	}

	get canSubmitEdit(): boolean {
		return (
			this.isNameValid &&
			this.isDescriptionValid &&
			(this.formName !== this.initialName || this.formDescription !== this.initialDescription)
		);
	}

	get isFormSubmitDisabled(): boolean {
		return this.submitting || (this.modalMode === 'add' ? !this.canSubmitAdd : !this.canSubmitEdit);
	}

	openAddModal = (): void => {
		this.editingId = null;
		this.formName = '';
		this.formDescription = '';
		this.initialName = '';
		this.initialDescription = '';
		this.deleteTarget = null;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'add';
	};

	openEditModal = (family: ProjectedFamily): void => {
		this.editingId = family.id;
		this.formName = family.name;
		this.formDescription = family.description;
		this.initialName = family.name;
		this.initialDescription = family.description;
		this.deleteTarget = null;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'edit';
	};

	openDeleteModal = (family: ProjectedFamily): void => {
		this.deleteTarget = family;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'delete';
	};

	closeModal = (): void => {
		if (this.submitting) {
			return;
		}
		this.modalMode = 'closed';
		this.modalErrorKey = null;
		this.editingId = null;
		this.deleteTarget = null;
	};

	dismissBanner = (): void => {
		this.bannerSuccessKey = null;
	};

	handleFormEnhance: SubmitFunction = () => {
		this.submitting = true;
		this.modalErrorKey = null;

		return async ({ result, update }) => {
			this.submitting = false;

			if (result.type === 'success') {
				const actionData = result.data as { successKey?: TranslationKey } | undefined;
				this.bannerSuccessKey = actionData?.successKey ?? null;
				this.modalMode = 'closed';
				this.editingId = null;
				this.deleteTarget = null;
				await update();
				return;
			}

			if (result.type === 'failure') {
				const actionData = result.data as { errorKey?: TranslationKey } | undefined;
				this.modalErrorKey = actionData?.errorKey ?? 'families.error.updateFailed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
}
