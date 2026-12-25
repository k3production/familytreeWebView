<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatDateTime } from '#lib/utils/format.js';
	import type { PageProps, SubmitFunction } from './$types';
	import type { ProjectedFamily } from './+page.server.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const MAX_NAME_LENGTH = 255;
	const MAX_DESCRIPTION_LENGTH = 1000;

	type ModalMode = 'closed' | 'add' | 'edit' | 'delete';

	let modalMode = $state<ModalMode>('closed');
	let submitting = $state(false);
	let bannerSuccessKey = $state<TranslationKey | null>(null);
	let modalErrorKey = $state<TranslationKey | null>(null);

	// Form state for Add & Edit
	let editingId = $state<number | null>(null);
	let formName = $state('');
	let formDescription = $state('');
	let initialName = $state('');
	let initialDescription = $state('');

	// Delete confirmation target
	let deleteTarget = $state<ProjectedFamily | null>(null);

	const trimmedNameLength = $derived(formName.trim().length);
	const trimmedDescriptionLength = $derived(formDescription.trim().length);

	const isNameValid = $derived(trimmedNameLength > 0 && trimmedNameLength <= MAX_NAME_LENGTH);
	const isDescriptionValid = $derived(trimmedDescriptionLength <= MAX_DESCRIPTION_LENGTH);

	const canSubmitAdd = $derived(isNameValid && isDescriptionValid);

	const canSubmitEdit = $derived(
		isNameValid &&
			isDescriptionValid &&
			(formName !== initialName || formDescription !== initialDescription)
	);

	const isFormSubmitDisabled = $derived(
		submitting || (modalMode === 'add' ? !canSubmitAdd : !canSubmitEdit)
	);

	const totalPagesDisplay = $derived(Math.max(1, data.pagination.totalPages));
	const currentPageDisplay = $derived(data.pagination.page + 1);
	const hasPreviousPage = $derived(!data.pagination.first && data.pagination.page > 0);
	const hasNextPage = $derived(
		!data.pagination.last && data.pagination.page + 1 < data.pagination.totalPages
	);

	function buildPageQuery(targetPage: number): string {
		const params = new URLSearchParams({
			page: String(Math.max(0, targetPage)),
			size: String(data.pagination.size),
			sort: data.pagination.sort
		});
		return params.toString();
	}

	function openAddModal(): void {
		editingId = null;
		formName = '';
		formDescription = '';
		initialName = '';
		initialDescription = '';
		deleteTarget = null;
		modalErrorKey = null;
		bannerSuccessKey = null;
		modalMode = 'add';
	}

	function openEditModal(family: ProjectedFamily): void {
		editingId = family.id;
		formName = family.name;
		formDescription = family.description;
		initialName = family.name;
		initialDescription = family.description;
		deleteTarget = null;
		modalErrorKey = null;
		bannerSuccessKey = null;
		modalMode = 'edit';
	}

	function openDeleteModal(family: ProjectedFamily): void {
		deleteTarget = family;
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
				modalErrorKey = actionData?.errorKey ?? 'families.error.updateFailed';
				await update({ reset: false });
				return;
			}

			await update();
		};
	};
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>{i18n.t('families.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section aria-labelledby="families-heading" class="mx-auto flex w-full max-w-6xl flex-col gap-6">
	<!-- Page Header with right-aligned Add action -->
	<header
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between"
	>
		<div class="min-w-0">
			<h1 id="families-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
				{i18n.t('families.heading')}
			</h1>
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('families.subtitle')}
			</p>
		</div>

		{#if data.isGlobalAdmin}
			<div class="flex shrink-0 items-center justify-end">
				<button
					type="button"
					onclick={openAddModal}
					title={i18n.t('families.action.add')}
					class="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-primary px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active motion-reduce:transition-none sm:px-5"
				>
					<i class="bi bi-plus-lg text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('families.action.add')}</span>
				</button>
			</div>
		{/if}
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
	{:else if data.families.length === 0}
		<div
			class="rounded-2xl border-2 border-brand-border bg-brand-card p-8 text-center text-lg leading-relaxed text-brand-muted"
		>
			<i class="bi bi-houses mb-3 block text-4xl text-brand-muted" aria-hidden="true"></i>
			<p>{i18n.t('families.empty')}</p>
		</div>
	{:else}
		<div
			aria-label={i18n.t('families.listLabel')}
			class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
		>
			<!-- Desktop column headers -->
			<div
				aria-hidden="true"
				class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="lg:col-span-1">{i18n.t('families.col.id')}</div>
				<div class="lg:col-span-3">{i18n.t('families.col.name')}</div>
				<div class="lg:col-span-4">{i18n.t('families.col.description')}</div>
				<div class="lg:col-span-2">{i18n.t('families.col.updatedAt')}</div>
				<div class="text-right lg:col-span-2">{i18n.t('families.col.actions')}</div>
			</div>

			<ul class="divide-y divide-brand-border">
				{#each data.families as family, index (family.id)}
					<li
						class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4 {index %
							2 ===
						0
							? 'bg-brand-card'
							: 'bg-brand-surface'}"
					>
						<div class="flex flex-col lg:col-span-1">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('families.col.id')}
							</span>
							<span class="font-mono text-base font-semibold text-brand-ink">{family.id}</span>
						</div>

						<div class="flex flex-col lg:col-span-3">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('families.col.name')}
							</span>
							<span class="font-semibold wrap-break-word text-brand-ink">{family.name}</span>
						</div>

						<div class="flex flex-col md:col-span-2 lg:col-span-4">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('families.col.description')}
							</span>
							{#if family.description}
								<span class="text-base wrap-break-word text-brand-ink">{family.description}</span>
							{:else}
								<span class="text-base text-brand-muted italic">
									{i18n.t('families.noDescription')}
								</span>
							{/if}
						</div>

						<div class="flex flex-col lg:col-span-2">
							<span class="text-base font-semibold text-brand-muted lg:sr-only">
								{i18n.t('families.col.updatedAt')}
							</span>
							<span class="text-base text-brand-muted">
								{formatDateTime(family.updatedAt, i18n.locale)}
							</span>
						</div>

						<!-- Row Edit & Delete Actions -->
						<div
							class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
						>
							<button
								type="button"
								onclick={() => openEditModal(family)}
								title={i18n.t('families.action.edit')}
								class="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-card px-3 py-2 text-base font-semibold text-brand-primary transition-colors hover:bg-brand-primary hover:text-white focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none"
							>
								<i class="bi bi-pencil-square text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
									{i18n.t('families.action.edit')}
								</span>
							</button>

							<button
								type="button"
								disabled={!data.isGlobalAdmin}
								onclick={() => openDeleteModal(family)}
								title={i18n.t('families.action.delete')}
								class="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-error-border bg-brand-card px-3 py-2 text-base font-semibold text-brand-error-ink transition-colors focus-visible:ring-4 focus-visible:ring-brand-error-border/25 focus-visible:outline-none motion-reduce:transition-none {data.isGlobalAdmin
									? 'cursor-pointer hover:bg-brand-error-bg'
									: 'cursor-not-allowed opacity-50'}"
							>
								<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
									{i18n.t('families.action.delete')}
								</span>
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</div>

		{#if data.pagination.totalPages > 1}
			<nav
				aria-label={i18n.t('families.pagination.navLabel')}
				class="flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-brand-border bg-brand-card px-5 py-4 sm:flex-row sm:px-6"
			>
				<p class="text-base font-medium text-brand-muted">
					{i18n.t('families.pagination.pageLabel')}
					<strong class="font-semibold text-brand-ink">{currentPageDisplay}</strong>
					{i18n.t('families.pagination.ofLabel')}
					<strong class="font-semibold text-brand-ink">{totalPagesDisplay}</strong>
					({data.pagination.totalElements}
					{i18n.t('families.pagination.totalLabel')})
				</p>

				<div class="flex items-center gap-3">
					{#if hasPreviousPage}
						<a
							href="{resolve('/(app)/settings/families')}?{buildPageQuery(
								data.pagination.page - 1
							)}"
							title={i18n.t('common.previous')}
							class="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-ink transition-colors hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none"
						>
							<i class="bi bi-chevron-left text-base leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">{i18n.t('common.previous')}</span>
						</a>
					{:else}
						<span
							aria-disabled="true"
							class="inline-flex min-h-12 min-w-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-muted opacity-50"
						>
							<i class="bi bi-chevron-left text-base leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">{i18n.t('common.previous')}</span>
						</span>
					{/if}

					{#if hasNextPage}
						<a
							href="{resolve('/(app)/settings/families')}?{buildPageQuery(
								data.pagination.page + 1
							)}"
							title={i18n.t('common.next')}
							class="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-ink transition-colors hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none"
						>
							<span class="sr-only sm:not-sr-only">{i18n.t('common.next')}</span>
							<i class="bi bi-chevron-right text-base leading-none" aria-hidden="true"></i>
						</a>
					{:else}
						<span
							aria-disabled="true"
							class="inline-flex min-h-12 min-w-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-muted opacity-50"
						>
							<span class="sr-only sm:not-sr-only">{i18n.t('common.next')}</span>
							<i class="bi bi-chevron-right text-base leading-none" aria-hidden="true"></i>
						</span>
					{/if}
				</div>
			</nav>
		{/if}
	{/if}
</section>

<!-- Add / Edit Modal Dialog -->
{#if modalMode === 'add' || modalMode === 'edit'}
	{@const isEdit = modalMode === 'edit'}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="family-form-modal-title"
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
					<h2 id="family-form-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
						{isEdit ? i18n.t('families.form.editTitle') : i18n.t('families.form.addTitle')}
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
						bind:value={formName}
						required
						maxlength={MAX_NAME_LENGTH}
						placeholder={i18n.t('families.form.namePlaceholder')}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
					/>
					<p class="text-base leading-relaxed text-brand-muted">
						{i18n.t('families.form.nameHint')} ({trimmedNameLength}/{MAX_NAME_LENGTH})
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
						bind:value={formDescription}
						maxlength={MAX_DESCRIPTION_LENGTH}
						placeholder={i18n.t('families.form.descriptionPlaceholder')}
						class="min-h-28 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base leading-relaxed text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
					></textarea>
					<p class="text-base leading-relaxed text-brand-muted">
						{i18n.t('families.form.descriptionHint')} ({trimmedDescriptionLength}/{MAX_DESCRIPTION_LENGTH})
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
								{i18n.t('families.action.update')}
							{:else}
								{i18n.t('families.action.add')}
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
		aria-labelledby="delete-family-modal-title"
		aria-describedby="delete-family-modal-description"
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
				<h2 id="delete-family-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
					{i18n.t('families.delete.title')}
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

			<p id="delete-family-modal-description" class="text-lg leading-relaxed text-brand-ink">
				{i18n.t('families.delete.messagePrefix')}
				<strong class="font-bold text-brand-ink">
					{deleteTarget.name} (ID: {deleteTarget.id})
				</strong>?
				{i18n.t('families.delete.messageSuffix')}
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
