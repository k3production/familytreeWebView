<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { UserRole } from '#lib/types/api.js';
	import type { SelectableFamily } from '../+page.server.js';
	import {
		MAX_EMAIL_LENGTH,
		MAX_FULL_NAME_LENGTH,
		MAX_USERNAME_LENGTH,
		MIN_USERNAME_LENGTH
	} from '../user-access.js';
	import type { UsersState } from '../users-state.svelte.js';
	import ModuleAccessEditor from './ModuleAccessEditor.svelte';
	import PersonPicker from './PersonPicker.svelte';

	interface Props {
		state: UsersState;
		families: SelectableFamily[];
	}

	let { state: pageState, families }: Props = $props();

	const i18n = getI18nContext();
	const isEdit = $derived(pageState.modalMode === 'edit');

	const availableRoles = $derived.by<UserRole[]>(() => {
		if (pageState.isGlobalAdminContext) {
			return ['ADMIN', 'FAMILY_ADMIN', 'USER'];
		}
		return ['USER', 'FAMILY_ADMIN'];
	});
</script>

<Modal
	open={pageState.modalMode === 'add' || pageState.modalMode === 'edit'}
	onclose={pageState.closeModal}
	labelledBy="user-form-modal-title"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="mb-5 flex items-start justify-between gap-4">
		<div>
			<h2 id="user-form-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{isEdit ? i18n.t('users.form.editTitle') : i18n.t('users.form.addTitle')}
			</h2>
			<p class="mt-1 text-base text-brand-muted">
				{i18n.t('common.requiredHint')}
			</p>
		</div>
		<Button
			variant="secondary"
			size="icon"
			onclick={pageState.closeModal}
			disabled={pageState.submitting}
			aria-label={i18n.t('sidebar.close')}
			title={i18n.t('sidebar.close')}
			class="shrink-0"
		>
			<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
		</Button>
	</div>

	{#if pageState.modalErrorKey}
		<Alert class="mb-5">
			<p>{i18n.t(pageState.modalErrorKey)}</p>
		</Alert>
	{/if}

	<form
		method="POST"
		action={isEdit ? '?/update' : '?/create'}
		use:enhance={pageState.handleFormEnhance}
		class="flex flex-col gap-5"
	>
		{#if isEdit && pageState.editingId !== null}
			<input type="hidden" name="id" value={pageState.editingId} />
		{/if}

		<!-- Username -->
		<div class="flex flex-col gap-1.5">
			<label for="user-username" class="text-base font-semibold text-brand-ink">
				{i18n.t('users.form.usernameLabel')}
				{#if !isEdit}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				{/if}
			</label>
			<input
				id="user-username"
				name="username"
				type="text"
				bind:value={pageState.formUsername}
				required={!isEdit}
				readonly={isEdit}
				disabled={pageState.submitting}
				minlength={MIN_USERNAME_LENGTH}
				maxlength={MAX_USERNAME_LENGTH}
				autocomplete="off"
				placeholder={i18n.t('users.form.usernamePlaceholder')}
				class={inputClasses(isEdit ? 'bg-brand-surface text-brand-muted' : '')}
			/>
			{#if !isEdit}
				<p class="text-base leading-relaxed text-brand-muted">
					{i18n.t('users.form.usernameHint')}
				</p>
			{/if}
		</div>

		<!-- Role -->
		<div class="flex flex-col gap-1.5">
			<label for="user-role" class="text-base font-semibold text-brand-ink">
				{i18n.t('users.form.roleLabel')}
				<span class="text-brand-error-ink" aria-hidden="true">*</span>
			</label>
			<select
				id="user-role"
				name="role"
				bind:value={pageState.formRole}
				disabled={pageState.submitting}
				class={inputClasses('font-medium')}
			>
				{#each availableRoles as roleOption (roleOption)}
					<option value={roleOption}>{i18n.t(`users.role.${roleOption}`)}</option>
				{/each}
			</select>
		</div>

		<!-- Target Family (Global Admin creating/editing non-ADMIN) -->
		{#if pageState.requiresFamilyPicker}
			<div class="flex flex-col gap-1.5">
				<label for="user-family" class="text-base font-semibold text-brand-ink">
					{i18n.t('users.form.familyLabel')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<select
					id="user-family"
					name="familyId"
					value={pageState.formFamilyId !== null ? String(pageState.formFamilyId) : ''}
					onchange={(event) => {
						const raw = event.currentTarget.value;
						const parsed = Number(raw);
						pageState.setFormFamilyId(Number.isInteger(parsed) && parsed > 0 ? parsed : null);
					}}
					disabled={pageState.submitting}
					required
					class={inputClasses('font-medium')}
				>
					<option value="">{i18n.t('users.form.familyPlaceholder')}</option>
					{#each families as family (family.id)}
						<option value={String(family.id)}>{family.name}</option>
					{/each}
				</select>
			</div>
		{/if}

		<!-- Linked Person (non-ADMIN roles) -->
		{#if pageState.requiresLinkedPerson}
			<PersonPicker
				selectedToken={pageState.formPersonToken}
				selectedName={pageState.formPersonName}
				familyId={pageState.requiresFamilyPicker ? pageState.formFamilyId : null}
				disabled={pageState.submitting ||
					(pageState.requiresFamilyPicker && pageState.formFamilyId === null)}
				onselect={pageState.selectPerson}
				onclear={pageState.clearPerson}
			/>
		{/if}

		<!-- Full Name (only for Global ADMIN creation or Edit mode; derived from linked person on Add) -->
		{#if pageState.requiresFullNameInput}
			<div class="flex flex-col gap-1.5">
				<label for="user-fullname" class="text-base font-semibold text-brand-ink">
					{i18n.t('users.form.fullNameLabel')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<input
					id="user-fullname"
					name="fullName"
					type="text"
					bind:value={pageState.formFullName}
					required
					disabled={pageState.submitting}
					maxlength={MAX_FULL_NAME_LENGTH}
					placeholder={i18n.t('users.form.fullNamePlaceholder')}
					class={inputClasses()}
				/>
			</div>
		{/if}

		<!-- Email (optional) -->
		<div class="flex flex-col gap-1.5">
			<label for="user-email" class="text-base font-semibold text-brand-ink">
				{i18n.t('users.form.emailLabel')}
			</label>
			<input
				id="user-email"
				name="email"
				type="email"
				bind:value={pageState.formEmail}
				disabled={pageState.submitting}
				maxlength={MAX_EMAIL_LENGTH}
				placeholder={i18n.t('users.form.emailPlaceholder')}
				class={inputClasses()}
			/>
		</div>

		<!-- Account Enabled -->
		<div class="flex flex-col gap-1.5">
			<input type="hidden" name="enabled" value={pageState.formEnabled ? 'true' : 'false'} />
			<label
				class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-3 text-base font-semibold text-brand-ink"
			>
				<input
					type="checkbox"
					bind:checked={pageState.formEnabled}
					disabled={pageState.submitting}
					class="size-5 shrink-0 accent-brand-primary"
				/>
				<span>{i18n.t('users.form.enabledLabel')}</span>
			</label>
		</div>

		{#if !isEdit}
			<div
				class="flex items-start gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4 text-base text-brand-ink"
			>
				<i class="bi bi-key-fill mt-0.5 shrink-0 text-xl text-brand-primary" aria-hidden="true"></i>
				<p class="leading-relaxed">{i18n.t('users.form.passwordAutoNotice')}</p>
			</div>
		{/if}

		<!-- Module Access -->
		<ModuleAccessEditor
			role={pageState.formRole}
			access={pageState.formModuleAccess}
			disabled={pageState.submitting}
			onchange={pageState.setModuleAccess}
		/>

		<!-- Centered single-row action buttons: Primary + Cancel -->
		<div class="mt-2 flex flex-row items-center justify-center gap-3">
			<Button
				type="submit"
				disabled={pageState.isFormSubmitDisabled}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<i
					class="bi {isEdit ? 'bi-check-lg' : 'bi-plus-lg'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span>
					{#if pageState.submitting}
						{i18n.t('common.saving')}
					{:else if isEdit}
						{i18n.t('users.action.update')}
					{:else}
						{i18n.t('users.action.add')}
					{/if}
				</span>
			</Button>

			<Button
				variant="secondary"
				onclick={pageState.closeModal}
				disabled={pageState.submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<span>{i18n.t('common.cancel')}</span>
			</Button>
		</div>
	</form>
</Modal>
