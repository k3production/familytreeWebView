<script lang="ts">
	import { enhance } from '$app/forms';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps, SubmitFunction } from './$types';
	import {
		DEFAULT_IMPORT_TYPE,
		IMPORT_TYPE_OPTIONS,
		type ImportTypeId,
		type ProjectedImportResult
	} from './importTypes.js';

	let { data, form }: PageProps = $props();

	const i18n = getI18nContext();

	let selectedImportType = $state<ImportTypeId>(DEFAULT_IMPORT_TYPE);
	let genFile = $state<File | null>(null);
	let datFile = $state<File | null>(null);
	let namFile = $state<File | null>(null);

	let genInputEl = $state<HTMLInputElement | null>(null);
	let datInputEl = $state<HTMLInputElement | null>(null);
	let namInputEl = $state<HTMLInputElement | null>(null);

	let submitting = $state(false);
	let importResult = $state<ProjectedImportResult | null>(null);
	let importErrorKey = $state<TranslationKey | null>(null);
	let importBackendMessage = $state<string | null>(null);

	const activeImportOption = $derived(
		IMPORT_TYPE_OPTIONS.find((option) => option.id === selectedImportType) ?? IMPORT_TYPE_OPTIONS[0]
	);

	function hasExpectedExtension(file: File | null, extension: '.gen' | '.dat' | '.nam'): boolean {
		return file !== null && file.size > 0 && file.name.toLowerCase().endsWith(extension);
	}

	const genFileValid = $derived(hasExpectedExtension(genFile, '.gen'));
	const datFileValid = $derived(hasExpectedExtension(datFile, '.dat'));
	const namFileValid = $derived(hasExpectedExtension(namFile, '.nam'));

	const genFileInvalid = $derived(genFile !== null && !genFileValid);
	const datFileInvalid = $derived(datFile !== null && !datFileValid);
	const namFileInvalid = $derived(namFile !== null && !namFileValid);

	const hasActiveFamily = $derived(data.activeFamilyId !== null);
	const isFormDisabled = $derived(submitting || !hasActiveFamily);

	const canSubmitImport = $derived(
		!isFormDisabled &&
			selectedImportType === 'famtree' &&
			genFileValid &&
			datFileValid &&
			namFileValid
	);

	const displayedResult = $derived<ProjectedImportResult | null>(
		importResult ?? (form?.success && 'result' in form ? (form.result ?? null) : null)
	);

	const displayedErrorKey = $derived<TranslationKey | null>(
		importErrorKey ?? (form && !form.success && 'errorKey' in form ? (form.errorKey ?? null) : null)
	);

	const displayedBackendMessage = $derived<string | null>(
		importBackendMessage ??
			(form && !form.success && 'backendMessage' in form ? (form.backendMessage ?? null) : null)
	);

	function formatFileSize(bytes: number): string {
		if (bytes < 1024) {
			return `${bytes} B`;
		}
		if (bytes < 1024 * 1024) {
			return `${(bytes / 1024).toFixed(1)} KB`;
		}
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	function handleFileChange(target: 'gen' | 'dat' | 'nam', event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files && input.files.length > 0 ? input.files[0] : null;
		importResult = null;
		importErrorKey = null;
		importBackendMessage = null;

		if (target === 'gen') {
			genFile = file;
		} else if (target === 'dat') {
			datFile = file;
		} else {
			namFile = file;
		}
	}

	function clearFile(target: 'gen' | 'dat' | 'nam'): void {
		if (target === 'gen') {
			genFile = null;
			if (genInputEl) {
				genInputEl.value = '';
			}
		} else if (target === 'dat') {
			datFile = null;
			if (datInputEl) {
				datInputEl.value = '';
			}
		} else {
			namFile = null;
			if (namInputEl) {
				namInputEl.value = '';
			}
		}
	}

	function resetAllFiles(): void {
		clearFile('gen');
		clearFile('dat');
		clearFile('nam');
	}

	const handleImportEnhance: SubmitFunction = () => {
		submitting = true;
		importResult = null;
		importErrorKey = null;
		importBackendMessage = null;

		return async ({ result, update }) => {
			submitting = false;

			if (result.type === 'success') {
				const actionData = result.data as
					{ success?: boolean; result?: ProjectedImportResult } | undefined;
				importResult = actionData?.result ?? null;
				resetAllFiles();
				await update({ reset: false });
				return;
			}

			if (result.type === 'failure') {
				const actionData = result.data as
					{ errorKey?: TranslationKey; backendMessage?: string | null } | undefined;
				importErrorKey = actionData?.errorKey ?? 'import.error.failed';
				importBackendMessage = actionData?.backendMessage ?? null;
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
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
		<div
			role="alert"
			class="flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
		>
			<i
				class="bi bi-exclamation-triangle-fill mt-0.5 shrink-0 text-xl leading-none"
				aria-hidden="true"
			></i>
			<p>{i18n.t('import.familyRequiredNotice')}</p>
		</div>
	{/if}

	{#if displayedResult}
		<div
			role="status"
			aria-live="polite"
			class="flex flex-col gap-4 rounded-2xl border-2 border-brand-primary bg-brand-card p-5 text-brand-ink shadow-xs sm:p-6"
		>
			<div class="flex items-start justify-between gap-3">
				<div class="flex items-start gap-3">
					<i
						class="bi bi-check-circle-fill mt-0.5 shrink-0 text-2xl leading-none text-brand-primary"
						aria-hidden="true"
					></i>
					<div>
						<h2 class="text-xl font-bold text-brand-primary">
							{i18n.t('import.result.successTitle')}
						</h2>
						<p class="mt-1 text-base leading-relaxed text-brand-muted">
							{i18n.t('import.result.successSummary')}
						</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (importResult = null)}
					aria-label={i18n.t('sidebar.close')}
					title={i18n.t('sidebar.close')}
					class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl text-brand-primary hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
				>
					<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				</button>
			</div>

			<dl class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">{i18n.t('import.result.source')}</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">{displayedResult.source}</dd>
				</div>
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">
						{i18n.t('import.result.personsImported')}
					</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">{displayedResult.personsImported}</dd>
				</div>
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">
						{i18n.t('import.result.parentChildImported')}
					</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">
						{displayedResult.parentChildRelationshipsImported}
					</dd>
				</div>
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">
						{i18n.t('import.result.partnershipsImported')}
					</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">
						{displayedResult.partnershipsImported}
					</dd>
				</div>
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">
						{i18n.t('import.result.additionalFieldsCreated')}
					</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">
						{displayedResult.additionalFieldDefinitionsCreated}
					</dd>
				</div>
				<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
					<dt class="text-base font-medium text-brand-muted">
						{i18n.t('import.result.additionalFieldValuesImported')}
					</dt>
					<dd class="mt-1 text-lg font-bold text-brand-ink">
						{displayedResult.additionalFieldValuesImported}
					</dd>
				</div>
			</dl>

			{#if displayedResult.warnings.length > 0}
				<div class="rounded-xl border-2 border-brand-border bg-brand-surface p-4">
					<h3 class="text-base font-bold text-brand-ink">
						{i18n.t('import.result.warningsHeading')} ({displayedResult.warnings.length})
					</h3>
					<ul class="mt-2 list-disc space-y-1 pl-5 text-base leading-relaxed text-brand-muted">
						{#each displayedResult.warnings as warning, index (`${index}-${warning}`)}
							<li>{warning}</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	{/if}

	{#if displayedErrorKey}
		<div
			role="alert"
			aria-live="assertive"
			class="flex items-start justify-between gap-3 rounded-2xl border-2 border-brand-error-border bg-brand-error-bg p-5 text-brand-error-ink shadow-xs"
		>
			<div class="flex items-start gap-3">
				<i
					class="bi bi-exclamation-circle-fill mt-0.5 shrink-0 text-2xl leading-none"
					aria-hidden="true"
				></i>
				<div>
					<h2 class="text-xl font-bold">{i18n.t('import.result.failureTitle')}</h2>
					<p class="mt-1 text-base leading-relaxed font-medium">{i18n.t(displayedErrorKey)}</p>
					{#if displayedBackendMessage}
						<p class="mt-2 text-base leading-relaxed">{displayedBackendMessage}</p>
					{/if}
				</div>
			</div>
			<button
				type="button"
				onclick={() => {
					importErrorKey = null;
					importBackendMessage = null;
				}}
				aria-label={i18n.t('sidebar.close')}
				title={i18n.t('sidebar.close')}
				class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl text-brand-error-ink hover:bg-brand-card/60 focus-visible:ring-4 focus-visible:ring-brand-error-border/25 focus-visible:outline-none"
			>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
			</button>
		</div>
	{/if}

	<!-- Import Form -->
	<form
		method="POST"
		enctype="multipart/form-data"
		use:enhance={handleImportEnhance}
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
				bind:value={selectedImportType}
				disabled={isFormDisabled}
				class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2.5 text-lg font-medium text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
			>
				{#each IMPORT_TYPE_OPTIONS as option (option.id)}
					<option value={option.id}>{i18n.t(option.labelKey)}</option>
				{/each}
			</select>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t(activeImportOption.descriptionKey)}
			</p>
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('import.type.hint')}
			</p>
		</div>

		{#if selectedImportType === 'famtree'}
			<div class="flex flex-col gap-5">
				<!-- GEN File -->
				<div
					class="flex flex-col gap-2 rounded-xl border-2 border-brand-border bg-brand-surface p-4"
				>
					<label for="import-gen-file" class="text-base font-semibold text-brand-ink">
						{i18n.t('import.field.genLabel')}
						<span class="text-brand-error-ink" aria-hidden="true">*</span>
					</label>
					<p id="import-gen-hint" class="text-base leading-relaxed text-brand-muted">
						{i18n.t('import.field.genHint')}
					</p>
					<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
						<input
							bind:this={genInputEl}
							id="import-gen-file"
							name="genFile"
							type="file"
							accept=".gen,.GEN"
							required
							disabled={isFormDisabled}
							aria-describedby="import-gen-hint"
							aria-invalid={genFileInvalid ? 'true' : undefined}
							onchange={(event) => handleFileChange('gen', event)}
							class="min-h-12 w-full cursor-pointer rounded-xl border-2 border-brand-border bg-brand-card px-3 py-2 text-base text-brand-ink file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-primary file:px-4 file:py-2 file:text-base file:font-semibold file:text-white hover:file:bg-brand-primary-hover focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
						/>
						{#if genFile}
							<button
								type="button"
								onclick={() => clearFile('gen')}
								disabled={isFormDisabled}
								title={i18n.t('import.field.clear')}
								class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2 text-base font-semibold text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
							>
								<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
								<span>{i18n.t('import.field.clear')}</span>
							</button>
						{/if}
					</div>
					{#if genFile && genFileValid}
						<p class="flex items-center gap-2 text-base font-medium text-brand-primary">
							<i class="bi bi-file-earmark-text shrink-0 text-lg" aria-hidden="true"></i>
							<span class="break-all">
								{i18n.t('import.field.selectedFile')}: {genFile.name} ({formatFileSize(
									genFile.size
								)})
							</span>
						</p>
					{:else if genFileInvalid}
						<p role="alert" class="text-base font-semibold text-brand-error-ink">
							{i18n.t('import.error.invalidGenFile')}
						</p>
					{/if}
				</div>

				<!-- DAT File -->
				<div
					class="flex flex-col gap-2 rounded-xl border-2 border-brand-border bg-brand-surface p-4"
				>
					<label for="import-dat-file" class="text-base font-semibold text-brand-ink">
						{i18n.t('import.field.datLabel')}
						<span class="text-brand-error-ink" aria-hidden="true">*</span>
					</label>
					<p id="import-dat-hint" class="text-base leading-relaxed text-brand-muted">
						{i18n.t('import.field.datHint')}
					</p>
					<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
						<input
							bind:this={datInputEl}
							id="import-dat-file"
							name="datFile"
							type="file"
							accept=".dat,.DAT"
							required
							disabled={isFormDisabled}
							aria-describedby="import-dat-hint"
							aria-invalid={datFileInvalid ? 'true' : undefined}
							onchange={(event) => handleFileChange('dat', event)}
							class="min-h-12 w-full cursor-pointer rounded-xl border-2 border-brand-border bg-brand-card px-3 py-2 text-base text-brand-ink file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-primary file:px-4 file:py-2 file:text-base file:font-semibold file:text-white hover:file:bg-brand-primary-hover focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
						/>
						{#if datFile}
							<button
								type="button"
								onclick={() => clearFile('dat')}
								disabled={isFormDisabled}
								title={i18n.t('import.field.clear')}
								class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2 text-base font-semibold text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
							>
								<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
								<span>{i18n.t('import.field.clear')}</span>
							</button>
						{/if}
					</div>
					{#if datFile && datFileValid}
						<p class="flex items-center gap-2 text-base font-medium text-brand-primary">
							<i class="bi bi-file-earmark-text shrink-0 text-lg" aria-hidden="true"></i>
							<span class="break-all">
								{i18n.t('import.field.selectedFile')}: {datFile.name} ({formatFileSize(
									datFile.size
								)})
							</span>
						</p>
					{:else if datFileInvalid}
						<p role="alert" class="text-base font-semibold text-brand-error-ink">
							{i18n.t('import.error.invalidDatFile')}
						</p>
					{/if}
				</div>

				<!-- NAM File -->
				<div
					class="flex flex-col gap-2 rounded-xl border-2 border-brand-border bg-brand-surface p-4"
				>
					<label for="import-nam-file" class="text-base font-semibold text-brand-ink">
						{i18n.t('import.field.namLabel')}
						<span class="text-brand-error-ink" aria-hidden="true">*</span>
					</label>
					<p id="import-nam-hint" class="text-base leading-relaxed text-brand-muted">
						{i18n.t('import.field.namHint')}
					</p>
					<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
						<input
							bind:this={namInputEl}
							id="import-nam-file"
							name="namFile"
							type="file"
							accept=".nam,.NAM"
							required
							disabled={isFormDisabled}
							aria-describedby="import-nam-hint"
							aria-invalid={namFileInvalid ? 'true' : undefined}
							onchange={(event) => handleFileChange('nam', event)}
							class="min-h-12 w-full cursor-pointer rounded-xl border-2 border-brand-border bg-brand-card px-3 py-2 text-base text-brand-ink file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-primary file:px-4 file:py-2 file:text-base file:font-semibold file:text-white hover:file:bg-brand-primary-hover focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
						/>
						{#if namFile}
							<button
								type="button"
								onclick={() => clearFile('nam')}
								disabled={isFormDisabled}
								title={i18n.t('import.field.clear')}
								class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2 text-base font-semibold text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
							>
								<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
								<span>{i18n.t('import.field.clear')}</span>
							</button>
						{/if}
					</div>
					{#if namFile && namFileValid}
						<p class="flex items-center gap-2 text-base font-medium text-brand-primary">
							<i class="bi bi-file-earmark-text shrink-0 text-lg" aria-hidden="true"></i>
							<span class="break-all">
								{i18n.t('import.field.selectedFile')}: {namFile.name} ({formatFileSize(
									namFile.size
								)})
							</span>
						</p>
					{:else if namFileInvalid}
						<p role="alert" class="text-base font-semibold text-brand-error-ink">
							{i18n.t('import.error.invalidNamFile')}
						</p>
					{/if}
				</div>
			</div>
		{/if}

		<!-- Submit Button -->
		<div class="flex justify-center pt-2">
			<button
				type="submit"
				disabled={!canSubmitImport}
				class="inline-flex min-h-12 w-full min-w-44 cursor-pointer items-center justify-center gap-2.5 rounded-xl border-2 border-brand-primary bg-brand-primary px-6 py-3 text-lg font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:w-auto"
			>
				<i
					class="bi {submitting ? 'bi-arrow-repeat' : 'bi-upload'} text-xl leading-none"
					aria-hidden="true"
				></i>
				<span>
					{submitting ? i18n.t('import.action.submitting') : i18n.t('import.action.submit')}
				</span>
			</button>
		</div>
	</form>
</section>
