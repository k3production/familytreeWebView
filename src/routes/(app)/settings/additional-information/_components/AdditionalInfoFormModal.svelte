<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AdditionalInfoState } from '../additional-info-state.svelte.js';

	interface Props {
		state: AdditionalInfoState;
		isGlobalAdmin: boolean;
		activeFamilyId: number | null;
	}

	let { state: pageState, isGlobalAdmin, activeFamilyId }: Props = $props();

	const i18n = getI18nContext();
	const isEdit = $derived(pageState.modalMode === 'edit');
</script>

<Modal
	open={pageState.modalMode === 'add' || pageState.modalMode === 'edit'}
	onclose={pageState.closeModal}
	labelledBy="field-form-modal-title"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="mb-5 flex items-start justify-between gap-4">
		<div>
			<h2 id="field-form-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{isEdit ? i18n.t('additionalInfo.form.editTitle') : i18n.t('additionalInfo.form.addTitle')}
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

		<!-- Field Name -->
		<div class="flex flex-col gap-1.5">
			<label for="field-name" class="text-base font-semibold text-brand-ink">
				{i18n.t('additionalInfo.form.nameLabel')}
				{#if !isEdit}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				{/if}
			</label>
			<input
				id="field-name"
				name="name"
				type="text"
				bind:value={pageState.formName}
				required={!isEdit}
				disabled={isEdit}
				maxlength="100"
				placeholder={i18n.t('additionalInfo.form.namePlaceholder')}
				class={inputClasses('font-mono')}
			/>
			<p class="text-base leading-relaxed text-brand-muted">
				{isEdit
					? i18n.t('additionalInfo.form.readOnlyNote')
					: i18n.t('additionalInfo.form.nameHint')}
			</p>
		</div>

		<!-- Display Name -->
		<div class="flex flex-col gap-1.5">
			<label for="field-display-name" class="text-base font-semibold text-brand-ink">
				{i18n.t('additionalInfo.form.displayNameLabel')}
				<span class="text-brand-error-ink" aria-hidden="true">*</span>
			</label>
			<input
				id="field-display-name"
				name="displayName"
				type="text"
				bind:value={pageState.formDisplayName}
				required
				maxlength="255"
				placeholder={i18n.t('additionalInfo.form.displayNamePlaceholder')}
				class={inputClasses()}
			/>
		</div>

		<!-- Field Type -->
		<div class="flex flex-col gap-1.5">
			<label for="field-type" class="text-base font-semibold text-brand-ink">
				{i18n.t('additionalInfo.form.fieldTypeLabel')}
				{#if !isEdit}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				{/if}
			</label>
			<select
				id="field-type"
				name="fieldType"
				bind:value={pageState.formFieldType}
				required={!isEdit}
				disabled={isEdit}
				class={inputClasses()}
			>
				<option value="">{i18n.t('additionalInfo.form.fieldTypePlaceholder')}</option>
				<option value="STRING">{i18n.t('additionalInfo.type.STRING')}</option>
				<option value="NUMBER">{i18n.t('additionalInfo.type.NUMBER')}</option>
				<option value="DATE">{i18n.t('additionalInfo.type.DATE')}</option>
			</select>
		</div>

		<!-- Sensitive PII -->
		<div class="flex flex-col gap-1.5">
			<label for="field-sensitive" class="text-base font-semibold text-brand-ink">
				{i18n.t('additionalInfo.form.sensitiveLabel')}
			</label>
			<select
				id="field-sensitive"
				name="sensitive"
				bind:value={pageState.formSensitive}
				class={inputClasses()}
			>
				{#if !isEdit}
					<option value="">{i18n.t('additionalInfo.form.sensitivePlaceholder')}</option>
				{/if}
				<option value="true">{i18n.t('additionalInfo.sensitive.yes')}</option>
				<option value="false">{i18n.t('additionalInfo.sensitive.no')}</option>
			</select>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('additionalInfo.form.sensitiveHint')}
			</p>
		</div>

		<!-- Scope -->
		{#if isGlobalAdmin}
			<div class="flex flex-col gap-1.5">
				<label for="field-scope" class="text-base font-semibold text-brand-ink">
					{i18n.t('additionalInfo.form.scopeLabel')}
				</label>
				<select
					id="field-scope"
					name="scope"
					bind:value={pageState.formScope}
					disabled={isEdit}
					class={inputClasses()}
				>
					{#if !isEdit}
						<option value="">{i18n.t('additionalInfo.form.scopePlaceholder')}</option>
					{/if}
					{#if activeFamilyId !== null || (isEdit && pageState.formScope === 'FAMILY')}
						<option value="FAMILY">{i18n.t('additionalInfo.scope.FAMILY')}</option>
					{/if}
					<option value="GLOBAL">{i18n.t('additionalInfo.scope.GLOBAL')}</option>
				</select>
				<p class="text-base leading-relaxed text-brand-muted">
					{i18n.t('additionalInfo.form.scopeHint')}
				</p>
			</div>
		{:else}
			<input type="hidden" name="scope" value="FAMILY" />
		{/if}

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
						{i18n.t('additionalInfo.action.update')}
					{:else}
						{i18n.t('additionalInfo.action.add')}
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
