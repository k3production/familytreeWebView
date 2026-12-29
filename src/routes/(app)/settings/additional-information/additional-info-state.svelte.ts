import type { SubmitFunction } from '$app/forms';
import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ProjectedAdditionalField } from './+page.server.js';

export type ModalMode = 'closed' | 'add' | 'edit' | 'delete';

export class AdditionalInfoState {
	modalMode = $state<ModalMode>('closed');
	submitting = $state(false);
	bannerSuccessKey = $state<TranslationKey | null>(null);
	modalErrorKey = $state<TranslationKey | null>(null);

	editingId = $state<number | null>(null);
	formName = $state('');
	formDisplayName = $state('');
	formFieldType = $state('');
	formSensitive = $state('');
	formScope = $state('');
	initialDisplayName = $state('');
	initialSensitive = $state('');

	deleteTarget = $state<ProjectedAdditionalField | null>(null);

	get canSubmitAdd(): boolean {
		return (
			this.formName.trim().length > 0 &&
			this.formDisplayName.trim().length > 0 &&
			this.formFieldType.length > 0
		);
	}

	get canSubmitEdit(): boolean {
		return (
			this.formDisplayName.trim().length > 0 &&
			(this.formDisplayName !== this.initialDisplayName ||
				this.formSensitive !== this.initialSensitive)
		);
	}

	get isFormSubmitDisabled(): boolean {
		return this.submitting || (this.modalMode === 'add' ? !this.canSubmitAdd : !this.canSubmitEdit);
	}

	openAddModal = (): void => {
		this.editingId = null;
		this.formName = '';
		this.formDisplayName = '';
		this.formFieldType = '';
		this.formSensitive = '';
		this.formScope = '';
		this.initialDisplayName = '';
		this.initialSensitive = '';
		this.deleteTarget = null;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'add';
	};

	openEditModal = (field: ProjectedAdditionalField): void => {
		const sensitiveValue = field.sensitive ? 'true' : 'false';
		this.editingId = field.id;
		this.formName = field.name;
		this.formDisplayName = field.displayName;
		this.formFieldType = field.fieldType;
		this.formSensitive = sensitiveValue;
		this.formScope = field.scope;
		this.initialDisplayName = field.displayName;
		this.initialSensitive = sensitiveValue;
		this.deleteTarget = null;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.modalMode = 'edit';
	};

	openDeleteModal = (field: ProjectedAdditionalField): void => {
		this.deleteTarget = field;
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
				this.modalErrorKey = actionData?.errorKey ?? 'additionalInfo.error.updateFailed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
}
