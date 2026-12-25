<script lang="ts">
	import { enhance } from '$app/forms';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AdditionalFieldScope, AdditionalFieldType } from '#lib/types/api.js';
	import type { PageProps, SubmitFunction } from './$types';
	import type { ProjectedAdditionalField } from './+page.server.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const FIELD_TYPE_LABEL_KEYS: Record<AdditionalFieldType, TranslationKey> = {
		STRING: 'additionalInfo.type.STRING',
		NUMBER: 'additionalInfo.type.NUMBER',
		DATE: 'additionalInfo.type.DATE'
	};

	const SCOPE_LABEL_KEYS: Record<AdditionalFieldScope, TranslationKey> = {
		GLOBAL: 'additionalInfo.scope.GLOBAL',
		FAMILY: 'additionalInfo.scope.FAMILY'
	};

	type ModalMode = 'closed' | 'add' | 'edit' | 'delete';

	let modalMode = $state<ModalMode>('closed');
	let submitting = $state(false);
	let bannerSuccessKey = $state<TranslationKey | null>(null);
	let modalErrorKey = $state<TranslationKey | null>(null);

	// Form state for Add & Edit
	let editingId = $state<number | null>(null);
	let formName = $state('');
	let formDisplayName = $state('');
	let formFieldType = $state('');
	let formSensitive = $state('');
	let formScope = $state('');
	let initialDisplayName = $state('');
	let initialSensitive = $state('');

	// Delete confirmation target
	let deleteTarget = $state<ProjectedAdditionalField | null>(null);

	const canSubmitAdd = $derived(
		formName.trim().length > 0 && formDisplayName.trim().length > 0 && formFieldType.length > 0
	);

	const canSubmitEdit = $derived(
		formDisplayName.trim().length > 0 &&
			(formDisplayName !== initialDisplayName || formSensitive !== initialSensitive)
	);

	const isFormSubmitDisabled = $derived(
		submitting || (modalMode === 'add' ? !canSubmitAdd : !canSubmitEdit)
	);

	function getFieldTypeLabel(fieldType: AdditionalFieldType): string {
		const key = FIELD_TYPE_LABEL_KEYS[fieldType];
		return key ? i18n.t(key) : fieldType;
	}

	function getScopeLabel(scope: AdditionalFieldScope): string {
		const key = SCOPE_LABEL_KEYS[scope];
		return key ? i18n.t(key) : scope;
	}

	function canModifyField(field: ProjectedAdditionalField): boolean {
		if (field.scope === 'GLOBAL') {
			return data.isGlobalAdmin;
		}
		return true;
	}

	function openAddModal(): void {
		editingId = null;
		formName = '';
		formDisplayName = '';
		formFieldType = '';
		formSensitive = '';
		formScope = '';
		initialDisplayName = '';
		initialSensitive = '';
		deleteTarget = null;
		modalErrorKey = null;
		bannerSuccessKey = null;
		modalMode = 'add';
	}

	function openEditModal(field: ProjectedAdditionalField): void {
		const sensitiveValue = field.sensitive ? 'true' : 'false';
		editingId = field.id;
		formName = field.name;
		formDisplayName = field.displayName;
		formFieldType = field.fieldType;
		formSensitive = sensitiveValue;
		formScope = field.scope;
		initialDisplayName = field.displayName;
		initialSensitive = sensitiveValue;
		deleteTarget = null;
		modalErrorKey = null;
		bannerSuccessKey = null;
		modalMode = 'edit';
	}

	function openDeleteModal(field: ProjectedAdditionalField): void {
		deleteTarget = field;
		modalErrorKey = null;
		bannerSuccessKey = null;
		modalMode = 'delete';
	}

	function closeModal(): void {
		if (submitting) {
			return;
		}
		modalMode = 'closed';
		modalErrorKey = null;
		editingId = null;
		deleteTarget = null;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && modalMode !== 'closed') {
			closeModal();
		}
	}

	const handleFormEnhance: SubmitFunction = () => {
		submitting = true;
		modalErrorKey = null;

		return async ({ result, update }) => {
			submitting = false;

			if (result.type === 'success') {
				const actionData = result.data as { successKey?: TranslationKey } | undefined;
				bannerSuccessKey = actionData?.successKey ?? null;
				modalMode = 'closed';
				editingId = null;
				deleteTarget = null;
				await update();
				return;
			}

			if (result.type === 'failure') {
				const actionData = result.data as { errorKey?: TranslationKey } | undefined;
				modalErrorKey = actionData?.errorKey ?? 'additionalInfo.error.updateFailed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>{i18n.t('additionalInfo.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section
	aria-labelledby="additional-info-heading"
	class="mx-auto flex w-full max-w-6xl flex-col gap-6"
>
	<!-- Page Header with right-aligned Add action -->
	<header
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between"
	>
		<div class="min-w-0">
			<h1
				id="additional-info-heading"
				class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
			>
				{i18n.t('additionalInfo.heading')}
			</h1>
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('additionalInfo.subtitle')}
			</p>
		</div>

		<div class="flex shrink-0 items-center justify-end">
			<button
				type="button"
				onclick={openAddModal}
				title={i18n.t('additionalInfo.action.add')}
				class="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-primary px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active motion-reduce:transition-none sm:px-5"
			>
				<i class="bi bi-plus-lg text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('additionalInfo.action.add')}</span>
			</button>
		</div>
	</header>

	{#if bannerSuccessKey}
		<div
			role="status"
			aria-live="polite"
			class="flex items-start justify-between gap-3 rounded-xl border-2 border-brand-primary bg-brand-card p-4 text-base leading-relaxed font-medium text-brand-primary"
		>
			<div class="flex items-start gap-3">
				<i class="bi bi-check-circle-fill mt-0.5 shrink-0 text-xl leading-none" aria-hidden="true"
				></i>
				<p>{i18n.t(bannerSuccessKey)}</p>
			</div>
			<button
				type="button"
				onclick={() => (bannerSuccessKey = null)}
				aria-label={i18n.t('sidebar.close')}
				title={i18n.t('sidebar.close')}
				class="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-brand-primary hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
			>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
			</button>
		</div>
	{/if}

	{#if data.errorKey}
		<div
			role="alert"
			aria-live="assertive"
			class="flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
		>
			<i class="bi bi-exclamation-circle mt-0.5 shrink-0 text-xl leading-none" aria-hidden="true"
			></i>
			<p>{i18n.t(data.errorKey)}</p>
		</div>
	{:else if data.fields.length === 0}
		<div
			class="rounded-2xl border-2 border-brand-border bg-brand-card p-8 text-center text-lg leading-relaxed text-brand-muted"
		>
			<i class="bi bi-inbox mb-3 block text-4xl text-brand-muted" aria-hidden="true"></i>
			<p>{i18n.t('additionalInfo.empty')}</p>
		</div>
	{:else}
		<div
			aria-label={i18n.t('additionalInfo.listLabel')}
			class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
		>
			<!-- Desktop column headers -->
			<div
				aria-hidden="true"
				class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="lg:col-span-1">{i18n.t('additionalInfo.col.id')}</div>
				<div class="lg:col-span-2">{i18n.t('additionalInfo.col.name')}</div>
				<div class="lg:col-span-3">{i18n.t('additionalInfo.col.displayName')}</div>
				<div class="lg:col-span-1">{i18n.t('additionalInfo.col.fieldType')}</div>
				<div class="lg:col-span-2">{i18n.t('additionalInfo.col.sensitive')}</div>
				<div class="lg:col-span-1">{i18n.t('additionalInfo.col.scope')}</div>
				<div class="text-right lg:col-span-2">{i18n.t('additionalInfo.col.actions')}</div>
			</div>

			<ul class="divide-y divide-brand-border">
				{#each data.fields as field, index (field.id)}
					{@const editable = canModifyField(field)}
					<li
						class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4 {index %
							2 ===
						0
							? 'bg-brand-card'
							: 'bg-brand-surface'}"
					>
						<div class="flex flex-col lg:col-span-1">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.id')}
							</span>
							<span class="font-mono text-base font-semibold text-brand-ink">{field.id}</span>
						</div>

						<div class="flex flex-col lg:col-span-2">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.name')}
							</span>
							<span class="font-mono text-base wrap-break-word text-brand-ink">{field.name}</span>
						</div>

						<div class="flex flex-col lg:col-span-3">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.displayName')}
							</span>
							<span class="font-medium wrap-break-word text-brand-ink">{field.displayName}</span>
						</div>

						<div class="flex flex-col lg:col-span-1">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.fieldType')}
							</span>
							<span
								class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-primary"
							>
								<span>{getFieldTypeLabel(field.fieldType)}</span>
							</span>
						</div>

						<div class="flex flex-col lg:col-span-2">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.sensitive')}
							</span>
							<span
								class="inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1 text-base font-semibold {field.sensitive
									? 'border-brand-error-border bg-brand-error-bg text-brand-error-ink'
									: 'border-brand-border bg-brand-card text-brand-muted'}"
							>
								<i
									class="bi {field.sensitive
										? 'bi-shield-lock'
										: 'bi-unlock'} text-base leading-none"
									aria-hidden="true"
								></i>
								<span>
									{field.sensitive
										? i18n.t('additionalInfo.sensitive.yes')
										: i18n.t('additionalInfo.sensitive.no')}
								</span>
							</span>
						</div>

						<div class="flex flex-col lg:col-span-1">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('additionalInfo.col.scope')}
							</span>
							<span
								class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-ink"
							>
								<i
									class="bi {field.scope === 'GLOBAL'
										? 'bi-globe2'
										: 'bi-people'} text-base leading-none text-brand-primary"
									aria-hidden="true"
								></i>
								<span>{getScopeLabel(field.scope)}</span>
							</span>
						</div>

						<!-- Row Edit & Delete Actions -->
						<div
							class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
						>
							<button
								type="button"
								disabled={!editable}
								onclick={() => openEditModal(field)}
								title={i18n.t('additionalInfo.action.edit')}
								class="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-card px-3 py-2 text-base font-semibold text-brand-primary transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none {editable
									? 'cursor-pointer hover:bg-brand-primary hover:text-white'
									: 'cursor-not-allowed opacity-50'}"
							>
								<i class="bi bi-pencil-square text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
									{i18n.t('additionalInfo.action.edit')}
								</span>
							</button>

							<button
								type="button"
								disabled={!editable}
								onclick={() => openDeleteModal(field)}
								title={i18n.t('additionalInfo.action.delete')}
								class="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-error-border bg-brand-card px-3 py-2 text-base font-semibold text-brand-error-ink transition-colors focus-visible:ring-4 focus-visible:ring-brand-error-border/25 focus-visible:outline-none motion-reduce:transition-none {editable
									? 'cursor-pointer hover:bg-brand-error-bg'
									: 'cursor-not-allowed opacity-50'}"
							>
								<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
									{i18n.t('additionalInfo.action.delete')}
								</span>
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>

<!-- Add / Edit Modal Dialog -->
{#if modalMode === 'add' || modalMode === 'edit'}
	{@const isEdit = modalMode === 'edit'}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="field-form-modal-title"
	>
		<button
			type="button"
			onclick={closeModal}
			aria-label={i18n.t('sidebar.close')}
			class="fixed inset-0 bg-brand-ink/60"
		></button>

		<div
			class="relative z-10 my-auto w-full max-w-xl rounded-2xl border-2 border-brand-border bg-brand-card p-6 shadow-xl sm:p-8"
		>
			<div class="mb-5 flex items-start justify-between gap-4">
				<div>
					<h2 id="field-form-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
						{isEdit
							? i18n.t('additionalInfo.form.editTitle')
							: i18n.t('additionalInfo.form.addTitle')}
					</h2>
					<p class="mt-1 text-base text-brand-muted">
						{i18n.t('common.requiredHint')}
					</p>
				</div>
				<button
					type="button"
					onclick={closeModal}
					disabled={submitting}
					aria-label={i18n.t('sidebar.close')}
					title={i18n.t('sidebar.close')}
					class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-brand-border bg-brand-surface text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
				>
					<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				</button>
			</div>

			{#if modalErrorKey}
				<div
					role="alert"
					aria-live="assertive"
					class="mb-5 flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
				>
					<i
						class="bi bi-exclamation-circle mt-0.5 shrink-0 text-xl leading-none"
						aria-hidden="true"
					></i>
					<p>{i18n.t(modalErrorKey)}</p>
				</div>
			{/if}

			<form
				method="POST"
				action={isEdit ? '?/update' : '?/create'}
				use:enhance={handleFormEnhance}
				class="flex flex-col gap-5"
			>
				{#if isEdit && editingId !== null}
					<input type="hidden" name="id" value={editingId} />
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
						bind:value={formName}
						required={!isEdit}
						disabled={isEdit}
						maxlength="100"
						placeholder={i18n.t('additionalInfo.form.namePlaceholder')}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 font-mono text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-brand-surface disabled:text-brand-muted"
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
						bind:value={formDisplayName}
						required
						maxlength="255"
						placeholder={i18n.t('additionalInfo.form.displayNamePlaceholder')}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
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
						bind:value={formFieldType}
						required={!isEdit}
						disabled={isEdit}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-brand-surface disabled:text-brand-muted"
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
						bind:value={formSensitive}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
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
				<div class="flex flex-col gap-1.5">
					<label for="field-scope" class="text-base font-semibold text-brand-ink">
						{i18n.t('additionalInfo.form.scopeLabel')}
					</label>
					<select
						id="field-scope"
						name="scope"
						bind:value={formScope}
						disabled={isEdit}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-brand-surface disabled:text-brand-muted"
					>
						{#if !isEdit}
							<option value="">{i18n.t('additionalInfo.form.scopePlaceholder')}</option>
						{/if}
						{#if data.activeFamilyId !== null || (isEdit && formScope === 'FAMILY')}
							<option value="FAMILY">{i18n.t('additionalInfo.scope.FAMILY')}</option>
						{/if}
						{#if data.isGlobalAdmin || (isEdit && formScope === 'GLOBAL')}
							<option value="GLOBAL">{i18n.t('additionalInfo.scope.GLOBAL')}</option>
						{/if}
					</select>
					<p class="text-base leading-relaxed text-brand-muted">
						{i18n.t('additionalInfo.form.scopeHint')}
					</p>
				</div>

				<!-- Centered single-row action buttons: Primary + Cancel -->
				<div class="mt-2 flex flex-row items-center justify-center gap-3">
					<button
						type="submit"
						disabled={isFormSubmitDisabled}
						class="inline-flex min-h-12 min-w-32 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-primary px-6 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
					>
						<i
							class="bi {isEdit ? 'bi-check-lg' : 'bi-plus-lg'} text-lg leading-none"
							aria-hidden="true"
						></i>
						<span>
							{#if submitting}
								{i18n.t('common.saving')}
							{:else if isEdit}
								{i18n.t('additionalInfo.action.update')}
							{:else}
								{i18n.t('additionalInfo.action.add')}
							{/if}
						</span>
					</button>

					<button
						type="button"
						onclick={closeModal}
						disabled={submitting}
						class="inline-flex min-h-12 min-w-32 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-6 py-2.5 text-base font-semibold text-brand-ink transition-colors hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
					>
						<span>{i18n.t('common.cancel')}</span>
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- Delete Confirmation Modal Dialog -->
{#if modalMode === 'delete' && deleteTarget}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
		role="alertdialog"
		aria-modal="true"
		aria-labelledby="delete-modal-title"
		aria-describedby="delete-modal-description"
	>
		<button
			type="button"
			onclick={closeModal}
			aria-label={i18n.t('sidebar.close')}
			class="fixed inset-0 bg-brand-ink/60"
		></button>

		<div
			class="relative z-10 my-auto w-full max-w-lg rounded-2xl border-2 border-brand-error-border bg-brand-card p-6 shadow-xl sm:p-8"
		>
			<div class="mb-4 flex items-center gap-3">
				<span
					class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-error-bg text-brand-error-ink"
				>
					<i class="bi bi-exclamation-triangle-fill text-2xl leading-none" aria-hidden="true"></i>
				</span>
				<h2 id="delete-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
					{i18n.t('additionalInfo.delete.title')}
				</h2>
			</div>

			{#if modalErrorKey}
				<div
					role="alert"
					aria-live="assertive"
					class="mb-4 flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
				>
					<i
						class="bi bi-exclamation-circle mt-0.5 shrink-0 text-xl leading-none"
						aria-hidden="true"
					></i>
					<p>{i18n.t(modalErrorKey)}</p>
				</div>
			{/if}

			<p id="delete-modal-description" class="text-lg leading-relaxed text-brand-ink">
				{i18n.t('additionalInfo.delete.messagePrefix')}
				<strong class="font-bold text-brand-ink">
					{deleteTarget.displayName} ({deleteTarget.name})
				</strong>?
				{i18n.t('additionalInfo.delete.messageSuffix')}
			</p>

			<form
				method="POST"
				action="?/delete"
				use:enhance={handleFormEnhance}
				class="mt-6 flex flex-row items-center justify-center gap-3"
			>
				<input type="hidden" name="id" value={deleteTarget.id} />

				<button
					type="submit"
					disabled={submitting}
					class="inline-flex min-h-12 min-w-32 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-error-border bg-brand-error-border px-6 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-error-ink focus-visible:ring-4 focus-visible:ring-brand-error-border/35 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
				>
					<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
					<span>
						{submitting ? i18n.t('common.deleting') : i18n.t('common.confirm')}
					</span>
				</button>

				<button
					type="button"
					onclick={closeModal}
					disabled={submitting}
					class="inline-flex min-h-12 min-w-32 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-6 py-2.5 text-base font-semibold text-brand-ink transition-colors hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
				>
					<span>{i18n.t('common.cancel')}</span>
				</button>
			</form>
		</div>
	</div>
{/if}
