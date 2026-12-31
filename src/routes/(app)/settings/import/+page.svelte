<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses, linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import FamTreeFileField from './_components/FamTreeFileField.svelte';
	import ImportConfirmModal from './_components/ImportConfirmModal.svelte';
	import ImportResultCard from './_components/ImportResultCard.svelte';
	import { ImportPageState } from './import-state.svelte.js';
	import { IMPORT_TYPE_OPTIONS, type ProjectedImportResult } from './importTypes.js';

	let { data, form }: PageProps = $props();

	const i18n = getI18nContext();
	const pageState = new ImportPageState();
	let formEl = $state<HTMLFormElement | null>(null);

	const hasActiveFamily = $derived(data.activeFamilyId !== null);
	const hasAnyFamily = $derived((data.availableFamilies?.length ?? 0) > 0);
	const isFormDisabled = $derived(pageState.submitting || !hasActiveFamily);
	const canSubmitImport = $derived(pageState.canSubmit(hasActiveFamily));

	function handleConfirmImport(): void {
		pageState.closeConfirmModal();
		formEl?.requestSubmit();
	}

	const displayedResult = $derived<ProjectedImportResult | null>(
		pageState.importResult ?? (form?.success && 'result' in form ? (form.result ?? null) : null)
	);

	const displayedErrorKey = $derived<TranslationKey | null>(
		pageState.importErrorKey ??
			(form && !form.success && 'errorKey' in form ? (form.errorKey ?? null) : null)
	);
</script>

<svelte:head>
	<title>{i18n.t('import.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section aria-labelledby="import-heading" class="mx-auto flex w-full max-w-4xl flex-col gap-6">
	<!-- Page Header -->
	<header class="rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6">
		<h1 id="import-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
			{i18n.t('import.heading')}
		</h1>
		<p class="mt-1 text-base leading-relaxed text-brand-muted">
			{i18n.t('import.subtitle')}
		</p>
	</header>

	{#if !hasActiveFamily}
		<Alert icon="bi-exclamation-triangle-fill">
			{#if !hasAnyFamily}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p>{i18n.t('common.noFamilyCreatedNotice')}</p>
					{#if data.isGlobalAdmin}
						<a
							href={resolve('/(app)/settings/families')}
							class={linkButtonClasses({ variant: 'outline-primary', class: 'px-4 py-2' })}
						>
							<i class="bi bi-houses text-lg leading-none" aria-hidden="true"></i>
							<span>{i18n.t('common.goToFamilies')}</span>
						</a>
					{/if}
				</div>
			{:else}
				<p>{i18n.t('import.familyRequiredNotice')}</p>
			{/if}
		</Alert>
	{/if}

	{#if displayedResult}
		<ImportResultCard result={displayedResult} ondismiss={pageState.dismissResult} />
	{/if}

	{#if displayedErrorKey}
		<Alert
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissError}
			class="rounded-2xl p-5 shadow-xs"
		>
			<h2 class="text-xl font-bold">{i18n.t('import.result.failureTitle')}</h2>
			<p class="mt-1 text-base leading-relaxed font-medium">{i18n.t(displayedErrorKey)}</p>
			<p class="mt-2 text-base leading-relaxed">{i18n.t('import.result.failureRollbackNote')}</p>
		</Alert>
	{/if}

	<!-- Import Form -->
	<form
		bind:this={formEl}
		method="POST"
		enctype="multipart/form-data"
		use:enhance={pageState.handleImportEnhance}
		class="flex flex-col gap-6 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
	>
		<p class="text-base leading-relaxed text-brand-muted">
			{i18n.t('common.requiredHint')}
		</p>

		<!-- Import Type Selector -->
		<div class="flex flex-col gap-2">
			<label for="import-type-select" class="text-base font-semibold text-brand-ink">
				{i18n.t('import.type.label')}
				<span class="text-brand-error-ink" aria-hidden="true">*</span>
			</label>
			<select
				id="import-type-select"
				name="importType"
				bind:value={pageState.selectedImportType}
				disabled={isFormDisabled}
				class={inputClasses('bg-brand-surface text-lg font-medium')}
			>
				{#each IMPORT_TYPE_OPTIONS as option (option.id)}
					<option value={option.id}>{i18n.t(option.labelKey)}</option>
				{/each}
			</select>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t(pageState.activeImportOption.descriptionKey)}
			</p>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('import.type.hint')}
			</p>
		</div>

		{#if pageState.selectedImportType === 'famtree'}
			<div class="flex flex-col gap-5">
				<FamTreeFileField
					id="import-gen-file"
					hintId="import-gen-hint"
					name="genFile"
					accept=".gen,.GEN"
					labelKey="import.field.genLabel"
					hintKey="import.field.genHint"
					invalidErrorKey="import.error.invalidGenFile"
					file={pageState.genFile}
					valid={pageState.genFileValid}
					invalid={pageState.genFileInvalid}
					disabled={isFormDisabled}
					bind:inputEl={pageState.genInputEl}
					onchange={(file: File | null) => pageState.setFile('gen', file)}
					onclear={() => pageState.clearFile('gen')}
				/>

				<FamTreeFileField
					id="import-dat-file"
					hintId="import-dat-hint"
					name="datFile"
					accept=".dat,.DAT"
					labelKey="import.field.datLabel"
					hintKey="import.field.datHint"
					invalidErrorKey="import.error.invalidDatFile"
					file={pageState.datFile}
					valid={pageState.datFileValid}
					invalid={pageState.datFileInvalid}
					disabled={isFormDisabled}
					bind:inputEl={pageState.datInputEl}
					onchange={(file: File | null) => pageState.setFile('dat', file)}
					onclear={() => pageState.clearFile('dat')}
				/>

				<FamTreeFileField
					id="import-nam-file"
					hintId="import-nam-hint"
					name="namFile"
					accept=".nam,.NAM"
					labelKey="import.field.namLabel"
					hintKey="import.field.namHint"
					invalidErrorKey="import.error.invalidNamFile"
					file={pageState.namFile}
					valid={pageState.namFileValid}
					invalid={pageState.namFileInvalid}
					disabled={isFormDisabled}
					bind:inputEl={pageState.namInputEl}
					onchange={(file: File | null) => pageState.setFile('nam', file)}
					onclear={() => pageState.clearFile('nam')}
				/>
			</div>
		{/if}

		<!-- Submit Button -->
		<div class="flex justify-center pt-2">
			<Button
				type="button"
				size="lg"
				disabled={!canSubmitImport}
				onclick={() => pageState.openConfirmModal(hasActiveFamily)}
				class="w-full min-w-44 gap-2.5 px-6 sm:w-auto"
			>
				<i
					class="bi {pageState.submitting ? 'bi-arrow-repeat' : 'bi-upload'} text-xl leading-none"
					aria-hidden="true"
				></i>
				<span>
					{pageState.submitting
						? i18n.t('import.action.submitting')
						: i18n.t('import.action.submit')}
				</span>
			</Button>
		</div>
	</form>
</section>

<ImportConfirmModal
	open={pageState.confirmModalOpen}
	submitting={pageState.submitting}
	oncancel={pageState.closeConfirmModal}
	onconfirm={handleConfirmImport}
/>
