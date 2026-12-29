<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import {
		MAX_DESCRIPTION_LENGTH,
		MAX_NAME_LENGTH,
		type FamiliesState
	} from '../families-state.svelte.js';

	interface Props {
		state: FamiliesState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();
	const isEdit = $derived(pageState.modalMode === 'edit');
</script>

<Modal
	open={pageState.modalMode === 'add' || pageState.modalMode === 'edit'}
	onclose={pageState.closeModal}
	labelledBy="family-form-modal-title"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="mb-5 flex items-start justify-between gap-4">
		<div>
			<h2 id="family-form-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{isEdit ? i18n.t('families.form.editTitle') : i18n.t('families.form.addTitle')}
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

		<!-- Family Name -->
		<div class="flex flex-col gap-1.5">
			<label for="family-name" class="text-base font-semibold text-brand-ink">
				{i18n.t('families.form.nameLabel')}
				<span class="text-brand-error-ink" aria-hidden="true">*</span>
			</label>
			<input
				id="family-name"
				name="name"
				type="text"
				bind:value={pageState.formName}
				required
				maxlength={MAX_NAME_LENGTH}
				placeholder={i18n.t('families.form.namePlaceholder')}
				class={inputClasses()}
			/>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('families.form.nameHint')} ({pageState.trimmedNameLength}/{MAX_NAME_LENGTH})
			</p>
		</div>

		<!-- Description -->
		<div class="flex flex-col gap-1.5">
			<label for="family-description" class="text-base font-semibold text-brand-ink">
				{i18n.t('families.form.descriptionLabel')}
			</label>
			<textarea
				id="family-description"
				name="description"
				rows="4"
				bind:value={pageState.formDescription}
				maxlength={MAX_DESCRIPTION_LENGTH}
				placeholder={i18n.t('families.form.descriptionPlaceholder')}
				class={inputClasses('min-h-28 leading-relaxed')}></textarea>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('families.form.descriptionHint')} ({pageState.trimmedDescriptionLength}/{MAX_DESCRIPTION_LENGTH})
			</p>
		</div>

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
						{i18n.t('families.action.update')}
					{:else}
						{i18n.t('families.action.add')}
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
