<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';
	import FlexibleDateInput from './FlexibleDateInput.svelte';

	interface Props {
		state: AddMemberState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();

	const isOpen = $derived(pageState.quickAddTarget !== null);

	function fieldError(field: string): string | null {
		if (pageState.quickAddFieldErrorKeys[field]) {
			return i18n.t(pageState.quickAddFieldErrorKeys[field]);
		}
		if (pageState.quickAddApiFieldErrors[field]) {
			return pageState.quickAddApiFieldErrors[field];
		}
		return null;
	}

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		await pageState.submitQuickAdd();
	}
</script>

<Modal
	open={isOpen}
	onclose={pageState.closeQuickAddModal}
	labelledBy="quick-add-person-title"
	describedBy="quick-add-person-subtitle"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div>
			<h2 id="quick-add-person-title" class="text-2xl font-bold text-brand-ink">
				{i18n.t('people.add.quickAdd.title')}
			</h2>
			<p id="quick-add-person-subtitle" class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('people.add.quickAdd.subtitle')}
			</p>
		</div>

		{#if pageState.quickAddErrorMessage}
			<Alert icon="bi-exclamation-circle-fill">
				<p>{pageState.quickAddErrorMessage}</p>
			</Alert>
		{/if}

		<form onsubmit={handleSubmit} class="flex flex-col gap-4" novalidate>
			<div class="flex flex-col gap-1.5">
				<label for="quick-add-full-name" class="text-base font-semibold text-brand-ink">
					{i18n.t('people.add.field.fullName')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<input
					id="quick-add-full-name"
					type="text"
					required
					bind:value={pageState.quickAddFullName}
					disabled={pageState.quickAddSubmitting}
					placeholder={i18n.t('people.add.field.fullNamePlaceholder')}
					class={inputClasses(cn(fieldError('fullName') && 'border-brand-error-border'))}
				/>
				{#if fieldError('fullName')}
					<p role="alert" class="text-base font-medium text-brand-error-ink">
						{fieldError('fullName')}
					</p>
				{/if}
			</div>

			<div class="flex flex-col gap-1.5">
				<label for="quick-add-sex" class="text-base font-semibold text-brand-ink">
					{i18n.t('people.add.field.sex')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<select
					id="quick-add-sex"
					required
					bind:value={pageState.quickAddSex}
					disabled={pageState.quickAddSubmitting}
					class={inputClasses(cn(fieldError('sex') && 'border-brand-error-border'))}
				>
					<option value="">{i18n.t('people.add.field.sexUnspecified')}</option>
					<option value="M">{i18n.t('people.add.field.sexMale')}</option>
					<option value="F">{i18n.t('people.add.field.sexFemale')}</option>
				</select>
				{#if fieldError('sex')}
					<p role="alert" class="text-base font-medium text-brand-error-ink">
						{fieldError('sex')}
					</p>
				{/if}
			</div>

			<FlexibleDateInput
				id="quick-add-dob"
				label={i18n.t('people.add.field.dateOfBirth')}
				bind:value={pageState.quickAddDateOfBirth}
				disabled={pageState.quickAddSubmitting}
				error={fieldError('dateOfBirth')}
			/>

			<div class="mt-2 flex flex-wrap items-center justify-center gap-3">
				<Button
					variant="secondary"
					onclick={pageState.closeQuickAddModal}
					disabled={pageState.quickAddSubmitting}
				>
					{i18n.t('common.cancel')}
				</Button>
				<Button
					type="submit"
					disabled={pageState.quickAddSubmitting ||
						!pageState.quickAddFullName.trim() ||
						!pageState.quickAddSex}
				>
					{pageState.quickAddSubmitting
						? i18n.t('people.add.quickAdd.submitting')
						: i18n.t('people.add.quickAdd.submit')}
				</Button>
			</div>
		</form>
	</div>
</Modal>
