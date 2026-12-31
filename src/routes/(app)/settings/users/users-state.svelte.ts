import type { SubmitFunction } from '$app/forms';
import type { TranslationKey } from '#lib/i18n/messages.js';
import type { ControllerModule, UserRole } from '#lib/types/api.js';
import type { PrefilledPerson, ProjectedUser } from './+page.server.js';
import {
	areModuleAccessEqual,
	createDefaultModuleAccess,
	EMAIL_PATTERN,
	MAX_EMAIL_LENGTH,
	MAX_FULL_NAME_LENGTH,
	MAX_USERNAME_LENGTH,
	MIN_USERNAME_LENGTH,
	USERNAME_PATTERN,
	type ModuleAccessSelection,
	type ModuleAccessState
} from './user-access.js';

export type UserModalMode =
	'closed' | 'add' | 'edit' | 'delete' | 'disable' | 'reset' | 'password-reveal';

export interface TemporaryPasswordReveal {
	username: string;
	password: string;
	reason: 'created' | 'reset';
}

export class UsersState {
	modalMode = $state<UserModalMode>('closed');
	submitting = $state(false);
	bannerSuccessKey = $state<TranslationKey | null>(null);
	bannerErrorKey = $state<TranslationKey | null>(null);
	modalErrorKey = $state<TranslationKey | null>(null);

	editingId = $state<number | null>(null);
	formUsername = $state('');
	formFullName = $state('');
	formEmail = $state('');
	formRole = $state<UserRole>('USER');
	formEnabled = $state(true);
	formFamilyId = $state<number | null>(null);
	formPersonToken = $state<string | null>(null);
	formPersonName = $state('');
	formModuleAccess = $state<ModuleAccessState>(createDefaultModuleAccess());

	initialFullName = $state('');
	initialEmail = $state('');
	initialRole = $state<UserRole>('USER');
	initialEnabled = $state(true);
	initialFamilyId = $state<number | null>(null);
	initialPersonToken = $state<string | null>(null);
	initialModuleAccess = $state<ModuleAccessState>(createDefaultModuleAccess());

	actionTarget = $state<ProjectedUser | null>(null);
	revealedPassword = $state<TemporaryPasswordReveal | null>(null);
	copiedPassword = $state(false);

	private readonly getIsGlobalAdminContext: () => boolean;
	private readonly getHasActiveFamily: () => boolean;

	constructor(options: { isGlobalAdminContext: () => boolean; hasActiveFamily: () => boolean }) {
		this.getIsGlobalAdminContext = options.isGlobalAdminContext;
		this.getHasActiveFamily = options.hasActiveFamily;
	}

	get isGlobalAdminContext(): boolean {
		return this.getIsGlobalAdminContext();
	}

	get hasActiveFamily(): boolean {
		return this.getHasActiveFamily();
	}

	get trimmedUsername(): string {
		return this.formUsername.trim();
	}

	get trimmedFullName(): string {
		return this.formFullName.trim();
	}

	get trimmedEmail(): string {
		return this.formEmail.trim();
	}

	get requiresLinkedPerson(): boolean {
		return this.formRole !== 'ADMIN';
	}

	get requiresFamilyPicker(): boolean {
		return this.isGlobalAdminContext && this.formRole !== 'ADMIN';
	}

	get requiresFullNameInput(): boolean {
		return this.modalMode === 'edit' || this.formRole === 'ADMIN';
	}

	get isUsernameValid(): boolean {
		const u = this.trimmedUsername;
		return (
			u.length >= MIN_USERNAME_LENGTH && u.length <= MAX_USERNAME_LENGTH && USERNAME_PATTERN.test(u)
		);
	}

	get isFullNameValid(): boolean {
		if (!this.requiresFullNameInput) {
			return true;
		}
		const n = this.trimmedFullName;
		return n.length > 0 && n.length <= MAX_FULL_NAME_LENGTH;
	}

	get isEmailValid(): boolean {
		const e = this.trimmedEmail;
		return e.length === 0 || (e.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(e));
	}

	get isRoleAllowedInContext(): boolean {
		if (this.formRole === 'ADMIN') {
			return this.isGlobalAdminContext;
		}
		return this.hasActiveFamily || this.isGlobalAdminContext;
	}

	get isFamilySelectionValid(): boolean {
		if (!this.requiresFamilyPicker) {
			return true;
		}
		return this.formFamilyId !== null && this.formFamilyId > 0;
	}

	get isPersonLinkValid(): boolean {
		if (!this.requiresLinkedPerson) {
			return true;
		}
		return Boolean(this.formPersonToken);
	}

	get canSubmitAdd(): boolean {
		return (
			this.isUsernameValid &&
			this.isFullNameValid &&
			this.isEmailValid &&
			this.isRoleAllowedInContext &&
			this.isFamilySelectionValid &&
			this.isPersonLinkValid
		);
	}

	get isEditDirty(): boolean {
		if (this.formFullName !== this.initialFullName) return true;
		if (this.formEmail !== this.initialEmail) return true;
		if (this.formRole !== this.initialRole) return true;
		if (this.formEnabled !== this.initialEnabled) return true;
		if (this.requiresFamilyPicker && this.formFamilyId !== this.initialFamilyId) return true;
		if (this.requiresLinkedPerson && this.formPersonToken !== this.initialPersonToken) {
			return true;
		}
		if (
			this.formRole === 'USER' &&
			!areModuleAccessEqual(this.formModuleAccess, this.initialModuleAccess)
		) {
			return true;
		}
		return false;
	}

	get canSubmitEdit(): boolean {
		return (
			this.isFullNameValid &&
			this.isEmailValid &&
			this.isRoleAllowedInContext &&
			this.isFamilySelectionValid &&
			this.isPersonLinkValid &&
			this.isEditDirty
		);
	}

	get isFormSubmitDisabled(): boolean {
		return this.submitting || (this.modalMode === 'add' ? !this.canSubmitAdd : !this.canSubmitEdit);
	}

	setModuleAccess = (mod: ControllerModule, level: ModuleAccessSelection): void => {
		this.formModuleAccess = {
			...this.formModuleAccess,
			[mod]: level
		};
	};

	setFormFamilyId = (familyId: number | null): void => {
		if (this.formFamilyId === familyId) return;
		this.formFamilyId = familyId;
		this.formPersonToken = null;
		this.formPersonName = '';
	};

	selectPerson = (person: { id: string; fullName: string }): void => {
		this.formPersonToken = person.id;
		this.formPersonName = person.fullName;
	};

	clearPerson = (): void => {
		this.formPersonToken = null;
		this.formPersonName = '';
	};

	openAddModal = (prefilledPerson?: PrefilledPerson | null): void => {
		this.editingId = null;
		this.formUsername = '';
		this.formFullName = '';
		this.formEmail = '';
		this.formRole = this.hasActiveFamily ? 'USER' : 'ADMIN';
		this.formEnabled = true;
		this.formFamilyId = null;
		this.formPersonToken = prefilledPerson?.token ?? null;
		this.formPersonName = prefilledPerson?.fullName ?? '';
		this.formModuleAccess = createDefaultModuleAccess();

		this.initialFullName = '';
		this.initialEmail = '';
		this.initialRole = this.formRole;
		this.initialEnabled = true;
		this.initialFamilyId = null;
		this.initialPersonToken = null;
		this.initialModuleAccess = createDefaultModuleAccess();

		this.actionTarget = null;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
		this.modalMode = 'add';
	};

	openEditModal = (user: ProjectedUser): void => {
		this.editingId = user.id;
		this.formUsername = user.username;
		this.formFullName = user.fullName;
		this.formEmail = user.email;
		this.formRole = user.role;
		this.formEnabled = user.enabled;
		this.formFamilyId = user.familyId;
		this.formPersonToken = user.personToken;
		this.formPersonName = user.personName ?? '';
		this.formModuleAccess = { ...user.controllerAccess };

		this.initialFullName = user.fullName;
		this.initialEmail = user.email;
		this.initialRole = user.role;
		this.initialEnabled = user.enabled;
		this.initialFamilyId = user.familyId;
		this.initialPersonToken = user.personToken;
		this.initialModuleAccess = { ...user.controllerAccess };

		this.actionTarget = user;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
		this.modalMode = 'edit';
	};

	openDeleteModal = (user: ProjectedUser): void => {
		this.actionTarget = user;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
		this.modalMode = 'delete';
	};

	openDisableModal = (user: ProjectedUser): void => {
		this.actionTarget = user;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
		this.modalMode = 'disable';
	};

	openResetModal = (user: ProjectedUser): void => {
		this.actionTarget = user;
		this.modalErrorKey = null;
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
		this.modalMode = 'reset';
	};

	closeModal = (): void => {
		if (this.submitting) {
			return;
		}
		this.modalMode = 'closed';
		this.modalErrorKey = null;
		this.editingId = null;
		this.actionTarget = null;
		this.revealedPassword = null;
		this.copiedPassword = false;
	};

	dismissBanner = (): void => {
		this.bannerSuccessKey = null;
		this.bannerErrorKey = null;
	};

	handleFormEnhance: SubmitFunction = () => {
		this.submitting = true;
		this.modalErrorKey = null;
		this.bannerErrorKey = null;

		return async ({ result, update }) => {
			this.submitting = false;

			if (result.type === 'success') {
				const data = result.data as
					| {
							action?: string;
							successKey?: TranslationKey;
							generatedPassword?: string;
							targetUsername?: string;
					  }
					| undefined;

				this.bannerSuccessKey = data?.successKey ?? null;

				if (data?.generatedPassword && data?.targetUsername) {
					this.revealedPassword = {
						username: data.targetUsername,
						password: data.generatedPassword,
						reason: data.action === 'resetPassword' ? 'reset' : 'created'
					};
					this.copiedPassword = false;
					this.editingId = null;
					this.actionTarget = null;
					this.modalMode = 'password-reveal';
				} else {
					this.modalMode = 'closed';
					this.editingId = null;
					this.actionTarget = null;
				}

				await update();
				return;
			}

			if (result.type === 'failure') {
				const data = result.data as { errorKey?: TranslationKey } | undefined;
				const key = data?.errorKey ?? 'users.error.updateFailed';
				if (this.modalMode === 'closed') {
					this.bannerErrorKey = key;
				} else {
					this.modalErrorKey = key;
				}
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
}
