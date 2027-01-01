<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses, linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PartnershipStatus } from '#lib/types/api.js';
	import type {
		ProjectedPersonSibling,
		ProjectedPersonSummary,
		SiblingType
	} from '#lib/types/people.js';
	import { cn } from '#lib/utils/cn.js';
	import FlexibleDateInput from '../../add/_components/FlexibleDateInput.svelte';
	import type { RelationshipRole } from '../../add/add-member-state.svelte.js';
	import { formatPersonDisambiguation } from '../../add/validation.js';
	import type {
		EditableRelationshipRow,
		PersonDetailState
	} from '../person-detail-state.svelte.js';
	import RelationshipSuggestionsPanel from './RelationshipSuggestionsPanel.svelte';

	interface Props {
		state: PersonDetailState;
		debounceMs?: number;
		onOpenTree?: () => void;
		onPrint?: () => Promise<void> | void;
	}

	let { state: pageState, debounceMs = 250, onOpenTree, onPrint }: Props = $props();

	const i18n = getI18nContext();

	let printing = $state(false);
	let printError = $state(false);

	async function handlePrintClick(): Promise<void> {
		if (!onPrint || printing) return;
		printing = true;
		printError = false;
		try {
			await onPrint();
		} catch {
			printError = true;
		} finally {
			printing = false;
		}
	}
	let fileInputEl = $state<HTMLInputElement | null>(null);

	// Inline search state for relationship comboboxes keyed by rowId
	let searchQueries = $state<Record<string, string>>({});
	let searchResults = $state<Record<string, ProjectedPersonSummary[]>>({});
	let searchingRows = $state<Record<string, boolean>>({});
	let searchDoneRows = $state<Record<string, boolean>>({});
	let searchTimers: Record<string, ReturnType<typeof setTimeout>> = {};
	let searchSeqs: Record<string, number> = {};

	const fieldsDisabled = $derived(
		!pageState.editMode || pageState.saving || !pageState.hasActiveFamily
	);
	const photoControlsDisabled = $derived(fieldsDisabled || !pageState.canUploadPhoto);

	function fieldError(field: string): string | null {
		if (pageState.fieldErrorKeys[field]) return i18n.t(pageState.fieldErrorKeys[field]);
		if (pageState.apiFieldErrors[field]) return pageState.apiFieldErrors[field];
		return null;
	}

	function quickAddFieldError(field: string): string | null {
		if (pageState.quickAddFieldErrorKeys[field]) {
			return i18n.t(pageState.quickAddFieldErrorKeys[field]);
		}
		if (pageState.quickAddApiFieldErrors[field]) return pageState.quickAddApiFieldErrors[field];
		return null;
	}

	const photoErrorText = $derived.by(() => {
		if (pageState.photoErrorKey) return i18n.t(pageState.photoErrorKey);
		return pageState.photoErrorMessage;
	});

	const bannerErrorText = $derived.by(() => {
		if (pageState.bannerErrorKey) return i18n.t(pageState.bannerErrorKey);
		return pageState.bannerErrorMessage;
	});

	async function handleFileChange(event: Event): Promise<void> {
		const target = event.currentTarget as HTMLInputElement;
		const file = target.files?.[0] ?? null;
		await pageState.selectPhoto(file);
		target.value = '';
	}

	function handleRemovePhoto(): void {
		pageState.removePhoto();
		if (fileInputEl) fileInputEl.value = '';
	}

	function handleRowSearchInput(role: RelationshipRole, rowId: string, value: string): void {
		searchQueries = { ...searchQueries, [rowId]: value };
		if (searchTimers[rowId]) {
			clearTimeout(searchTimers[rowId]);
		}

		const trimmed = value.trim();
		if (trimmed.length < 2) {
			searchResults = { ...searchResults, [rowId]: [] };
			searchingRows = { ...searchingRows, [rowId]: false };
			searchDoneRows = { ...searchDoneRows, [rowId]: false };
			return;
		}

		searchingRows = { ...searchingRows, [rowId]: true };
		searchDoneRows = { ...searchDoneRows, [rowId]: false };
		const seq = (searchSeqs[rowId] ?? 0) + 1;
		searchSeqs[rowId] = seq;

		searchTimers[rowId] = setTimeout(() => {
			void (async () => {
				try {
					const found = await pageState.searchPeopleForRow(role, rowId, trimmed);
					if (searchSeqs[rowId] === seq) {
						searchResults = { ...searchResults, [rowId]: found };
						searchingRows = { ...searchingRows, [rowId]: false };
						searchDoneRows = { ...searchDoneRows, [rowId]: true };
					}
				} catch {
					if (searchSeqs[rowId] === seq) {
						searchResults = { ...searchResults, [rowId]: [] };
						searchingRows = { ...searchingRows, [rowId]: false };
						searchDoneRows = { ...searchDoneRows, [rowId]: true };
					}
				}
			})();
		}, debounceMs);
	}

	function clearRowSearchState(rowId: string): void {
		if (searchTimers[rowId]) {
			clearTimeout(searchTimers[rowId]);
			delete searchTimers[rowId];
		}
		searchSeqs[rowId] = (searchSeqs[rowId] ?? 0) + 1;

		const nextQueries = { ...searchQueries };
		delete nextQueries[rowId];
		searchQueries = nextQueries;

		const nextResults = { ...searchResults };
		delete nextResults[rowId];
		searchResults = nextResults;

		const nextSearching = { ...searchingRows };
		delete nextSearching[rowId];
		searchingRows = nextSearching;

		const nextDone = { ...searchDoneRows };
		delete nextDone[rowId];
		searchDoneRows = nextDone;
	}

	function clearAllSearchState(): void {
		for (const timer of Object.values(searchTimers)) {
			clearTimeout(timer);
		}
		searchTimers = {};
		searchSeqs = {};
		searchQueries = {};
		searchResults = {};
		searchingRows = {};
		searchDoneRows = {};
	}

	onDestroy(() => {
		for (const timer of Object.values(searchTimers)) {
			clearTimeout(timer);
		}
		searchTimers = {};
	});

	function pickRowPerson(
		role: RelationshipRole,
		rowId: string,
		person: ProjectedPersonSummary
	): void {
		pageState.selectPersonForRow(role, rowId, person);
		clearRowSearchState(rowId);
	}

	function handleClearRowSelection(role: RelationshipRole, rowId: string): void {
		pageState.selectPersonForRow(role, rowId, null);
		clearRowSearchState(rowId);
	}

	function handleRemoveRow(role: RelationshipRole, rowId: string): void {
		pageState.removeRow(role, rowId);
		clearRowSearchState(rowId);
	}

	function handleToggleEditMode(): void {
		const wasEditing = pageState.editMode;
		pageState.toggleEditMode();
		if (wasEditing && !pageState.editMode) {
			clearAllSearchState();
		}
	}

	function handleCancelEdit(): void {
		pageState.cancelEdit();
		if (!pageState.editMode) {
			clearAllSearchState();
		}
	}

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const saved = await pageState.save();
		if (saved) {
			clearAllSearchState();
		}
	}

	async function handleQuickAddSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		const targetRowId = pageState.quickAddTarget?.rowId ?? null;
		const created = await pageState.submitQuickAdd();
		if (created && targetRowId) {
			clearRowSearchState(targetRowId);
		}
	}

	function resolveSiblingType(sibling: ProjectedPersonSibling): SiblingType {
		if (sibling.siblingType) return sibling.siblingType;
		if (!sibling.isHalfSibling) return 'FULL';
		if (sibling.sharedParent?.sex === 'M') return 'PATERNAL_HALF';
		if (sibling.sharedParent?.sex === 'F') return 'MATERNAL_HALF';
		return 'HALF';
	}

	function siblingBadgeKey(type: SiblingType): TranslationKey {
		switch (type) {
			case 'FULL':
				return 'people.detail.siblings.fullSiblingBadge';
			case 'PATERNAL_HALF':
				return 'people.detail.siblings.paternalHalfSiblingBadge';
			case 'MATERNAL_HALF':
				return 'people.detail.siblings.maternalHalfSiblingBadge';
			case 'HALF':
				return 'people.detail.siblings.halfSiblingBadge';
		}
	}

	function siblingBadgeClasses(type: SiblingType): string {
		switch (type) {
			case 'FULL':
				return 'border-brand-border bg-brand-surface text-brand-ink';
			case 'PATERNAL_HALF':
				return 'border-sky-300 bg-sky-50 text-sky-900';
			case 'MATERNAL_HALF':
				return 'border-rose-300 bg-rose-50 text-rose-900';
			case 'HALF':
				return 'border-brand-primary/40 bg-brand-card text-brand-primary';
		}
	}
</script>

{#snippet inlinePersonLink(person: ProjectedPersonSummary)}
	{#if !pageState.editMode}
		<button
			type="button"
			onclick={() => pageState.openRelatedPerson(person)}
			class="inline-flex min-h-12 cursor-pointer items-center rounded-lg border-2 border-brand-primary/35 bg-brand-card px-3 py-1.5 text-base font-semibold text-brand-primary underline underline-offset-4 transition-colors hover:border-brand-primary hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
		>
			{person.fullName}
		</button>
	{:else}
		<span
			class="inline-flex min-h-12 items-center rounded-lg border-2 border-brand-border bg-brand-card px-3 py-1.5 text-base font-semibold text-brand-ink"
		>
			{person.fullName}
		</span>
	{/if}
{/snippet}

{#snippet siblingRowItem(sibling: ProjectedPersonSibling)}
	{@const details = formatPersonDisambiguation(sibling.person)}
	{@const sType = resolveSiblingType(sibling)}
	<div
		class="flex min-h-12 flex-col justify-center gap-1 border-b border-brand-border px-4 py-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface"
	>
		<div class="flex flex-wrap items-center gap-2">
			{#if !pageState.editMode}
				<button
					type="button"
					onclick={() => pageState.openRelatedPerson(sibling.person)}
					class="min-h-12 cursor-pointer text-left text-base font-bold text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
				>
					{sibling.person.fullName}
				</button>
			{:else}
				<span class="text-base font-semibold text-brand-ink">
					{sibling.person.fullName}
				</span>
			{/if}
			<span
				class="rounded-md border border-brand-border bg-brand-card px-2 py-0.5 text-sm text-brand-muted"
			>
				#{sibling.person.id}
			</span>
			<span
				class={cn(
					'rounded-md border px-2 py-0.5 text-sm font-semibold',
					siblingBadgeClasses(sType)
				)}
			>
				{i18n.t(siblingBadgeKey(sType))}
			</span>
		</div>
		{#if details}
			<p class="text-base text-brand-muted">{details}</p>
		{/if}
	</div>
{/snippet}

{#snippet childRowItem(row: EditableRelationshipRow, inputId: string)}
	<div
		class="flex flex-col gap-3 border-b border-brand-border p-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface sm:flex-row sm:items-start"
	>
		<div class="min-w-0 flex-1">
			{@render relationshipPersonCell('child', row.rowId, row.selectedPerson, inputId)}
			{#if row.errorKey || row.errorMessage}
				<p role="alert" class="mt-1.5 text-base font-medium text-brand-error-ink">
					{row.errorKey ? i18n.t(row.errorKey) : row.errorMessage}
				</p>
			{/if}
		</div>
		{#if pageState.editMode}
			<Button
				variant="danger-outline"
				size="icon"
				disabled={fieldsDisabled}
				onclick={() => handleRemoveRow('child', row.rowId)}
				aria-label={i18n.t('people.add.rel.removeRow')}
				title={i18n.t('people.add.rel.removeRow')}
			>
				<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
			</Button>
		{/if}
	</div>
{/snippet}

{#snippet relationshipPersonCell(
	role: RelationshipRole,
	rowId: string,
	selectedPerson: ProjectedPersonSummary | null,
	inputId: string
)}
	{#if selectedPerson}
		{@const details = formatPersonDisambiguation(selectedPerson)}
		<div
			class="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-brand-primary bg-brand-surface px-3 py-2"
		>
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2">
					{#if !pageState.editMode}
						<button
							type="button"
							onclick={() => pageState.openRelatedPerson(selectedPerson)}
							class="cursor-pointer text-left text-base font-bold text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
						>
							{selectedPerson.fullName}
						</button>
					{:else}
						<span class="text-base font-semibold text-brand-ink">{selectedPerson.fullName}</span>
					{/if}
					<span
						class="rounded-md border border-brand-border bg-brand-card px-2 py-0.5 text-sm text-brand-muted"
					>
						#{selectedPerson.id}
					</span>
					{#if pageState.isQuickAddedPerson(selectedPerson.id)}
						<span class="rounded-md bg-brand-primary px-2 py-0.5 text-sm font-semibold text-white">
							{i18n.t('people.add.rel.quickAddedBadge')}
						</span>
					{/if}
				</div>
				{#if details}
					<p class="text-base text-brand-muted">{details}</p>
				{/if}
			</div>

			{#if !fieldsDisabled}
				<Button
					variant="ghost"
					size="icon"
					onclick={() => handleClearRowSelection(role, rowId)}
					aria-label={i18n.t('people.add.rel.clearSelection')}
					title={i18n.t('people.add.rel.clearSelection')}
				>
					<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				</Button>
			{/if}
		</div>
	{:else}
		<div class="relative">
			<input
				id={inputId}
				type="search"
				value={searchQueries[rowId] ?? ''}
				oninput={(e) => handleRowSearchInput(role, rowId, e.currentTarget.value)}
				disabled={fieldsDisabled}
				autocomplete="off"
				placeholder={i18n.t('people.add.rel.searchPlaceholder')}
				aria-label={i18n.t('people.add.rel.personColumn')}
				class={inputClasses('px-3 py-2')}
			/>

			{#if !fieldsDisabled && (searchQueries[rowId] ?? '').trim().length >= 2}
				<div
					class="mt-1.5 rounded-xl border-2 border-brand-border bg-brand-card p-2 shadow-lg"
					role="region"
					aria-live="polite"
				>
					{#if searchingRows[rowId]}
						<p class="px-3 py-2 text-base text-brand-muted">{i18n.t('people.add.rel.searching')}</p>
					{:else if (searchResults[rowId] ?? []).length > 0}
						<ul class="flex flex-col gap-1" role="listbox">
							{#each searchResults[rowId] ?? [] as person (person.id)}
								{@const details = formatPersonDisambiguation(person)}
								<li>
									<button
										type="button"
										onclick={() => pickRowPerson(role, rowId, person)}
										class="flex min-h-12 w-full cursor-pointer flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
									>
										<span class="text-base font-semibold text-brand-ink">{person.fullName}</span>
										{#if details}
											<span class="text-base text-brand-muted">{details}</span>
										{/if}
									</button>
								</li>
							{/each}
						</ul>
						<div class="mt-2 border-t border-brand-border pt-2">
							<Button
								variant="outline-primary"
								fullWidth
								onclick={() => pageState.openQuickAddModal(role, rowId, searchQueries[rowId] ?? '')}
							>
								<i class="bi bi-person-plus text-lg leading-none" aria-hidden="true"></i>
								<span>{i18n.t('people.add.rel.addPersonButton')}</span>
							</Button>
						</div>
					{:else if searchDoneRows[rowId]}
						<div class="flex flex-col gap-2 px-2 py-2">
							<p class="text-base text-brand-muted">{i18n.t('people.add.rel.noResults')}</p>
							<Button
								variant="outline-primary"
								fullWidth
								onclick={() => pageState.openQuickAddModal(role, rowId, searchQueries[rowId] ?? '')}
							>
								<i class="bi bi-person-plus text-lg leading-none" aria-hidden="true"></i>
								<span>{i18n.t('people.add.rel.addPersonButton')}</span>
							</Button>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
{/snippet}

<section
	aria-labelledby="person-detail-heading"
	class="mx-auto flex w-full max-w-6xl flex-col gap-6"
>
	<!-- Page Header with Top-Right Edit Toggle -->
	<header
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between"
	>
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-3">
				<h1
					id="person-detail-heading"
					class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
				>
					{pageState.fullName || i18n.t('people.detail.heading')}
				</h1>
				<span
					class="rounded-lg border-2 border-brand-border bg-brand-surface px-3 py-1 text-base font-semibold text-brand-muted"
				>
					{i18n.t('people.detail.idLabel')}: #{pageState.personId}
				</span>
			</div>
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{pageState.editMode
					? i18n.t('people.detail.editSubtitle')
					: i18n.t('people.detail.subtitle')}
			</p>
		</div>

		<div class="flex shrink-0 flex-wrap items-center justify-end gap-2 sm:gap-3">
			<a
				href={resolve('/(app)/people/search')}
				title={i18n.t('common.backToSearch')}
				class={linkButtonClasses({ variant: 'secondary', size: 'md' })}
			>
				<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('common.backToSearch')}</span>
			</a>

			{#if onOpenTree && pageState.hasActiveFamily}
				<Button variant="secondary" onclick={onOpenTree} title={i18n.t('people.detail.viewTree')}>
					<i class="bi bi-diagram-3 text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('people.detail.viewTree')}</span>
				</Button>
			{/if}

			{#if onPrint && pageState.hasActiveFamily}
				<Button
					variant="secondary"
					onclick={handlePrintClick}
					disabled={printing || pageState.saving}
					title={printing ? i18n.t('people.detail.printing') : i18n.t('people.detail.print')}
				>
					<i
						class={cn(
							'bi text-lg leading-none',
							printing
								? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
								: 'bi-printer'
						)}
						aria-hidden="true"
					></i>
					<span class="sr-only sm:not-sr-only">
						{printing ? i18n.t('people.detail.printing') : i18n.t('people.detail.print')}
					</span>
				</Button>
			{/if}

			{#if pageState.canEdit}
				<Button
					variant={pageState.editMode ? 'secondary' : 'primary'}
					onclick={handleToggleEditMode}
					disabled={pageState.saving || !pageState.hasActiveFamily}
					aria-pressed={pageState.editMode}
					title={pageState.editMode
						? i18n.t('people.detail.action.cancelEdit')
						: i18n.t('people.detail.action.edit')}
				>
					<i
						class="bi {pageState.editMode ? 'bi-x-lg' : 'bi-pencil-square'} text-lg leading-none"
						aria-hidden="true"
					></i>
					<span class="sr-only sm:not-sr-only">
						{pageState.editMode
							? i18n.t('people.detail.action.cancelEdit')
							: i18n.t('people.detail.action.edit')}
					</span>
				</Button>
			{/if}
		</div>
	</header>

	{#if pageState.bannerSuccess}
		<Alert
			variant="success"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissSuccessBanner}
		>
			<p>{i18n.t('people.detail.successUpdated')}</p>
		</Alert>
	{/if}

	{#if pageState.bannerPendingApproval}
		<Alert
			variant="success"
			icon="bi-hourglass-split"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissSuccessBanner}
		>
			<p>{i18n.t('people.pendingApproval.banner')}</p>
		</Alert>
	{/if}

	{#if printError}
		<Alert
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={() => (printError = false)}
		>
			<p>{i18n.t('people.detail.printError')}</p>
		</Alert>
	{/if}

	{#if bannerErrorText}
		<Alert
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissErrorBanner}
		>
			<p>{bannerErrorText}</p>
		</Alert>
	{/if}

	{#if pageState.suggestionBannerKey}
		<Alert
			variant="success"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissSuggestionBanner}
		>
			<p>{i18n.t(pageState.suggestionBannerKey)}</p>
		</Alert>
	{/if}

	<RelationshipSuggestionsPanel state={pageState} />

	<form onsubmit={handleSubmit} class="flex flex-col gap-6" novalidate>
		<!-- Top Section: Person Form (Left) + Photo (Right) -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<div
				class="flex flex-col gap-5 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 lg:col-span-2"
			>
				<h2 class="text-xl font-bold text-brand-ink">
					{i18n.t('people.add.section.person')}
				</h2>

				<div class="flex flex-col gap-1.5">
					<label for="detail-full-name" class="text-base font-semibold text-brand-ink">
						{i18n.t('people.add.field.fullName')}
						<span class="text-brand-error-ink" aria-hidden="true">*</span>
					</label>
					<input
						id="detail-full-name"
						type="text"
						required
						bind:value={pageState.fullName}
						disabled={fieldsDisabled}
						placeholder={i18n.t('people.add.field.fullNamePlaceholder')}
						class={inputClasses(cn(fieldError('fullName') && 'border-brand-error-border'))}
					/>
					{#if fieldError('fullName')}
						<p role="alert" class="text-base font-medium text-brand-error-ink">
							{fieldError('fullName')}
						</p>
					{/if}
				</div>

				<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
					<div class="flex flex-col gap-1.5">
						<label for="detail-alias" class="text-base font-semibold text-brand-ink">
							{i18n.t('people.add.field.alias')}
						</label>
						<input
							id="detail-alias"
							type="text"
							bind:value={pageState.alias}
							disabled={fieldsDisabled}
							placeholder={i18n.t('people.add.field.aliasPlaceholder')}
							class={inputClasses()}
						/>
					</div>

					<div class="flex flex-col gap-1.5">
						<label for="detail-sex" class="text-base font-semibold text-brand-ink">
							{i18n.t('people.add.field.sex')}
						</label>
						<select
							id="detail-sex"
							bind:value={pageState.sex}
							disabled={fieldsDisabled}
							class={inputClasses()}
						>
							<option value="">{i18n.t('people.add.field.sexUnspecified')}</option>
							<option value="M">{i18n.t('people.add.field.sexMale')}</option>
							<option value="F">{i18n.t('people.add.field.sexFemale')}</option>
						</select>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
					<FlexibleDateInput
						id="detail-dob"
						label={i18n.t('people.add.field.dateOfBirth')}
						bind:value={pageState.dateOfBirth}
						disabled={fieldsDisabled}
						readonly={!pageState.editMode}
						error={fieldError('dateOfBirth')}
					/>
					<FlexibleDateInput
						id="detail-dod"
						label={i18n.t('people.add.field.dateOfDeath')}
						bind:value={pageState.dateOfDeath}
						disabled={fieldsDisabled}
						readonly={!pageState.editMode}
						error={fieldError('dateOfDeath')}
					/>
				</div>

				<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
					<div class="flex flex-col gap-1.5">
						<label for="detail-pob" class="text-base font-semibold text-brand-ink">
							{i18n.t('people.add.field.placeOfBirth')}
						</label>
						<input
							id="detail-pob"
							type="text"
							bind:value={pageState.placeOfBirth}
							disabled={fieldsDisabled}
							placeholder={i18n.t('people.add.field.placeOfBirthPlaceholder')}
							class={inputClasses()}
						/>
					</div>

					<div class="flex flex-col gap-1.5">
						<label for="detail-pii" class="text-base font-semibold text-brand-ink">
							{i18n.t('people.add.field.piiVisibility')}
						</label>
						<select
							id="detail-pii"
							bind:value={pageState.piiVisibility}
							disabled={fieldsDisabled}
							class={inputClasses()}
						>
							<option value="MASKED">{i18n.t('people.add.field.piiVisibility.MASKED')}</option>
							<option value="UNMASKED_TO_PARENTS">
								{i18n.t('people.add.field.piiVisibility.UNMASKED_TO_PARENTS')}
							</option>
							<option value="UNMASKED_TO_ALL">
								{i18n.t('people.add.field.piiVisibility.UNMASKED_TO_ALL')}
							</option>
						</select>
					</div>
				</div>

				<div class="flex flex-col gap-1.5">
					<label for="detail-address" class="text-base font-semibold text-brand-ink">
						{i18n.t('people.add.field.address')}
					</label>
					<textarea
						id="detail-address"
						rows="2"
						bind:value={pageState.address}
						disabled={fieldsDisabled}
						placeholder={i18n.t('people.add.field.addressPlaceholder')}
						class={inputClasses('min-h-20 resize-y')}></textarea>
				</div>
			</div>

			<!-- Photo Card -->
			<div
				class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 lg:col-span-1"
			>
				<h2 class="text-xl font-bold text-brand-ink">
					{i18n.t('people.add.section.photo')}
				</h2>

				<div
					class="mx-auto flex aspect-square w-full max-w-60 items-center justify-center overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-surface"
				>
					{#if pageState.displayedPhotoSrc}
						<img
							src={pageState.displayedPhotoSrc}
							alt={i18n.t('people.add.photo.previewAlt')}
							class="size-full object-cover"
						/>
					{:else}
						<i class="bi bi-person-fill text-8xl text-brand-muted/60" aria-hidden="true"></i>
					{/if}
				</div>

				<input
					bind:this={fileInputEl}
					id="detail-photo-input"
					type="file"
					accept="image/jpeg,image/png,image/webp"
					disabled={photoControlsDisabled}
					onchange={handleFileChange}
					aria-label={i18n.t('people.add.photo.choose')}
					class="sr-only"
				/>

				{#if pageState.editMode}
					<div class="flex flex-wrap justify-center gap-2">
						<Button
							variant="outline-primary"
							onclick={() => fileInputEl?.click()}
							disabled={photoControlsDisabled}
						>
							<i class="bi bi-camera text-lg leading-none" aria-hidden="true"></i>
							<span>
								{pageState.displayedPhotoSrc
									? i18n.t('people.add.photo.replace')
									: i18n.t('people.add.photo.choose')}
							</span>
						</Button>

						{#if pageState.displayedPhotoSrc}
							<Button
								variant="danger-outline"
								onclick={handleRemovePhoto}
								disabled={photoControlsDisabled}
							>
								<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
								<span>{i18n.t('people.add.photo.remove')}</span>
							</Button>
						{/if}
					</div>

					{#if photoErrorText}
						<Alert icon="bi-exclamation-circle-fill">
							<p>{photoErrorText}</p>
						</Alert>
					{/if}

					<div
						class="space-y-1 rounded-xl border-2 border-brand-border bg-brand-surface p-3 text-base text-brand-muted"
					>
						<p class="font-medium text-brand-ink">{i18n.t('people.add.photo.warning')}</p>
						<p>{i18n.t('people.add.photo.constraints')}</p>
					</div>
				{/if}
			</div>
		</div>

		<!-- Relationships Section -->
		<div
			class="flex flex-col gap-6 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
		>
			<h2 class="text-xl font-bold text-brand-ink">
				{i18n.t('people.add.section.relationships')}
			</h2>

			<!-- Parents -->
			<section aria-labelledby="detail-parents-heading" class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 id="detail-parents-heading" class="text-lg font-bold text-brand-ink">
						{i18n.t('people.add.rel.parentsTitle')}
					</h3>
					{#if pageState.editMode}
						<Button
							variant="outline-primary"
							onclick={() => pageState.addRow('parent')}
							disabled={fieldsDisabled}
						>
							<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
							<span>{i18n.t('people.add.rel.addParentRow')}</span>
						</Button>
					{/if}
				</div>

				{#if pageState.parentRows.length === 0}
					<p class="text-base text-brand-muted">{i18n.t('people.detail.emptyRelationships')}</p>
				{:else}
					<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
						{#each pageState.parentRows as row, idx (row.rowId)}
							<div
								class="flex flex-col gap-3 border-b border-brand-border p-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface sm:flex-row sm:items-start"
							>
								<div class="min-w-0 flex-1">
									{@render relationshipPersonCell(
										'parent',
										row.rowId,
										row.selectedPerson,
										`detail-parent-${idx}`
									)}
									{#if row.errorKey || row.errorMessage}
										<p role="alert" class="mt-1.5 text-base font-medium text-brand-error-ink">
											{row.errorKey ? i18n.t(row.errorKey) : row.errorMessage}
										</p>
									{/if}
								</div>
								{#if pageState.editMode}
									<Button
										variant="danger-outline"
										size="icon"
										disabled={fieldsDisabled}
										onclick={() => handleRemoveRow('parent', row.rowId)}
										aria-label={i18n.t('people.add.rel.removeRow')}
										title={i18n.t('people.add.rel.removeRow')}
									>
										<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
									</Button>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<!-- Siblings (Read-only, derived from shared parents) -->
			<section aria-labelledby="detail-siblings-heading" class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center gap-2">
					<h3 id="detail-siblings-heading" class="text-lg font-bold text-brand-ink">
						{i18n.t('people.detail.siblings.title')}
					</h3>
					<span
						class="rounded-md border border-brand-border bg-brand-surface px-2.5 py-0.5 text-sm font-semibold text-brand-muted"
					>
						{i18n.t('people.detail.siblings.readOnlyBadge')}
					</span>
				</div>

				<div
					class="flex items-start gap-2.5 rounded-xl border-2 border-brand-border bg-brand-surface p-3.5 text-base leading-relaxed text-brand-muted"
				>
					<i
						class="bi bi-info-circle-fill mt-0.5 shrink-0 text-lg leading-none text-brand-primary"
						aria-hidden="true"
					></i>
					<p>{i18n.t('people.detail.siblings.derivedNotice')}</p>
				</div>

				{#if pageState.editMode}
					<div
						role="status"
						class={cn(
							'flex items-start gap-2.5 rounded-xl border-2 bg-brand-surface p-3.5 text-base leading-relaxed font-medium text-brand-ink',
							pageState.isParentsDirty ? 'border-brand-primary' : 'border-brand-border'
						)}
					>
						<i
							class="bi bi-exclamation-triangle-fill mt-0.5 shrink-0 text-lg leading-none text-brand-primary"
							aria-hidden="true"
						></i>
						<p>{i18n.t('people.detail.siblings.editPendingNotice')}</p>
					</div>
				{/if}

				{#if pageState.siblings.length === 0}
					<p class="text-base text-brand-muted">
						{pageState.parentRows.length === 0
							? i18n.t('people.detail.siblings.emptyNoParents')
							: i18n.t('people.detail.siblings.emptyNone')}
					</p>
				{:else if pageState.hasHalfSiblings}
					<div class="flex flex-col gap-4">
						{#each pageState.siblingGroups as group (group.key)}
							{@const isMutedGroup =
								group.kind === 'HALF' && !group.otherParent && group.sharedParents.length === 0}
							<div
								role="group"
								class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border bg-brand-card shadow-xs"
							>
								<div
									class={cn(
										'flex flex-wrap items-center justify-between gap-2 border-b-2 border-l-4 px-4 py-2.5 text-base text-brand-ink',
										isMutedGroup
											? 'border-b-brand-border border-l-brand-muted bg-brand-border/35'
											: 'border-b-brand-primary/30 border-l-brand-primary bg-tree-zone-current'
									)}
								>
									<div class="flex min-w-0 flex-wrap items-center gap-2">
										<span
											class={cn(
												'inline-flex items-center gap-1.5 text-base font-bold',
												isMutedGroup ? 'text-brand-muted' : 'text-brand-primary'
											)}
										>
											<i class="bi bi-people-fill text-lg leading-none" aria-hidden="true"></i>
											<span>{i18n.t('people.add.rel.parentsTitle')}:</span>
										</span>
										<span class="flex flex-wrap items-center gap-1.5">
											{#if group.kind === 'FULL'}
												{#if group.sharedParents.length > 0}
													{#each group.sharedParents as parent, pIdx (parent.id)}
														{#if pIdx > 0}
															<span class="font-semibold text-brand-muted">&amp;</span>
														{/if}
														{@render inlinePersonLink(parent)}
													{/each}
												{:else}
													<span class="font-bold">
														{i18n.t('people.detail.siblings.fullSiblingBadge')}
													</span>
												{/if}
											{:else}
												{#if group.sharedParents.length > 0}
													{@render inlinePersonLink(group.sharedParents[0])}
													<span class="font-semibold text-brand-muted">&amp;</span>
												{/if}
												{#if group.otherParent}
													{@render inlinePersonLink(group.otherParent)}
												{:else}
													<span class="font-semibold text-brand-muted">
														{i18n.t('people.detail.siblings.groupOtherParentUnknown')}
													</span>
												{/if}
											{/if}
										</span>
									</div>
									<span
										class={cn(
											'shrink-0 rounded-full bg-brand-card px-3 py-0.5 text-base font-bold',
											isMutedGroup
												? 'border border-brand-border text-brand-muted'
												: 'border-2 border-brand-primary/35 text-brand-primary'
										)}
									>
										{group.siblings.length}
									</span>
								</div>
								<div class="bg-brand-card pl-3 sm:pl-4">
									<div
										class={cn(
											'border-l-4',
											isMutedGroup ? 'border-brand-border' : 'border-brand-primary/25'
										)}
									>
										{#each group.siblings as sibling (sibling.person.id)}
											{@render siblingRowItem(sibling)}
										{/each}
									</div>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
						{#each pageState.siblings as sibling (sibling.person.id)}
							{@render siblingRowItem(sibling)}
						{/each}
					</div>
				{/if}
			</section>

			<!-- Partnerships -->
			<section aria-labelledby="detail-partnerships-heading" class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 id="detail-partnerships-heading" class="text-lg font-bold text-brand-ink">
						{i18n.t('people.add.rel.partnershipsTitle')}
					</h3>
					{#if pageState.editMode}
						<Button
							variant="outline-primary"
							onclick={() => pageState.addRow('partnership')}
							disabled={fieldsDisabled}
						>
							<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
							<span>{i18n.t('people.add.rel.addPartnershipRow')}</span>
						</Button>
					{/if}
				</div>

				{#if pageState.partnershipRows.length === 0}
					<p class="text-base text-brand-muted">{i18n.t('people.detail.emptyRelationships')}</p>
				{:else}
					<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
						{#each pageState.partnershipRows as row, idx (row.rowId)}
							<div
								class="flex flex-col gap-4 border-b border-brand-border p-4 last:border-b-0 odd:bg-brand-card even:bg-brand-surface"
							>
								<div class="flex flex-col gap-3 sm:flex-row sm:items-start">
									<div class="min-w-0 flex-1">
										{@render relationshipPersonCell(
											'partnership',
											row.rowId,
											row.selectedPerson,
											`detail-partner-${idx}`
										)}
									</div>
									{#if pageState.editMode}
										<Button
											variant="danger-outline"
											size="icon"
											disabled={fieldsDisabled}
											onclick={() => handleRemoveRow('partnership', row.rowId)}
											aria-label={i18n.t('people.add.rel.removeRow')}
											title={i18n.t('people.add.rel.removeRow')}
										>
											<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
										</Button>
									{/if}
								</div>

								<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
									<div class="flex flex-col gap-1.5">
										<label
											for="detail-partnership-status-{idx}"
											class="text-base font-semibold text-brand-ink"
										>
											{i18n.t('people.add.rel.statusColumn')}
										</label>
										<select
											id="detail-partnership-status-{idx}"
											value={row.status}
											disabled={fieldsDisabled}
											onchange={(e) =>
												pageState.updatePartnershipRow(row.rowId, {
													status: e.currentTarget.value as PartnershipStatus
												})}
											class={inputClasses('px-3 py-2')}
										>
											<option value="SPOUSE">{i18n.t('people.add.rel.status.SPOUSE')}</option>
											<option value="EX_SPOUSE">{i18n.t('people.add.rel.status.EX_SPOUSE')}</option>
										</select>
									</div>

									<FlexibleDateInput
										id="detail-partnership-start-{idx}"
										label={i18n.t('people.add.rel.startDateColumn')}
										value={row.startDate}
										disabled={fieldsDisabled}
										readonly={!pageState.editMode}
										compact
										error={row.startDateErrorKey ? i18n.t(row.startDateErrorKey) : null}
										onchange={(val: string) =>
											pageState.updatePartnershipRow(row.rowId, { startDate: val })}
									/>

									<FlexibleDateInput
										id="detail-partnership-end-{idx}"
										label={i18n.t('people.add.rel.endDateColumn')}
										value={row.endDate}
										disabled={fieldsDisabled}
										readonly={!pageState.editMode}
										compact
										error={row.endDateErrorKey ? i18n.t(row.endDateErrorKey) : null}
										onchange={(val: string) =>
											pageState.updatePartnershipRow(row.rowId, { endDate: val })}
									/>
								</div>

								{#if row.errorKey || row.errorMessage}
									<p role="alert" class="text-base font-medium text-brand-error-ink">
										{row.errorKey ? i18n.t(row.errorKey) : row.errorMessage}
									</p>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<!-- Children -->
			<section aria-labelledby="detail-children-heading" class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 id="detail-children-heading" class="text-lg font-bold text-brand-ink">
						{i18n.t('people.add.rel.childrenTitle')}
					</h3>
					{#if pageState.editMode}
						<Button
							variant="outline-primary"
							onclick={() => pageState.addRow('child')}
							disabled={fieldsDisabled}
						>
							<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
							<span>{i18n.t('people.add.rel.addChildRow')}</span>
						</Button>
					{/if}
				</div>

				{#if pageState.childRows.length === 0}
					<p class="text-base text-brand-muted">{i18n.t('people.detail.emptyRelationships')}</p>
				{:else if pageState.shouldGroupChildrenBySpouse}
					<div class="flex flex-col gap-4">
						{#each pageState.childGroups as group (group.key)}
							{@const isMutedGroup = group.kind !== 'PARTNER'}
							<div
								role="group"
								class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border bg-brand-card shadow-xs"
							>
								<div
									class={cn(
										'flex flex-wrap items-center justify-between gap-2 border-b-2 border-l-4 px-4 py-2.5 text-base text-brand-ink',
										isMutedGroup
											? 'border-b-brand-border border-l-brand-muted bg-brand-border/35'
											: 'border-b-brand-primary/30 border-l-brand-primary bg-tree-zone-current'
									)}
								>
									<div class="flex min-w-0 flex-wrap items-center gap-2">
										{#if group.kind === 'PARTNER' && group.partner}
											<span
												class="inline-flex items-center gap-1.5 text-base font-bold text-brand-primary"
											>
												<i
													class={cn(
														'bi text-lg leading-none',
														group.partnershipStatus === 'EX_SPOUSE'
															? 'bi-heartbreak-fill text-brand-error-border'
															: 'bi-heart-fill'
													)}
													aria-hidden="true"
												></i>
												<span>{i18n.t('people.detail.children.groupWithPartner')}</span>
											</span>
											{@render inlinePersonLink(group.partner)}
											{#if group.partnershipStatus}
												<span
													class="rounded-md border border-brand-border bg-brand-card px-2.5 py-0.5 text-base font-medium text-brand-muted"
												>
													{group.partnershipStatus === 'EX_SPOUSE'
														? i18n.t('people.add.rel.status.EX_SPOUSE')
														: i18n.t('people.add.rel.status.SPOUSE')}
												</span>
											{/if}
										{:else if group.kind === 'UNSAVED'}
											<span
												class="inline-flex items-center gap-1.5 text-base font-semibold text-brand-ink"
											>
												<i
													class="bi bi-plus-circle text-lg leading-none text-brand-muted"
													aria-hidden="true"
												></i>
												<span>{i18n.t('people.detail.children.groupNewUnsaved')}</span>
											</span>
										{:else}
											<span
												class="inline-flex items-center gap-1.5 text-base font-semibold text-brand-ink"
											>
												<i
													class="bi bi-question-circle text-lg leading-none text-brand-muted"
													aria-hidden="true"
												></i>
												<span>{i18n.t('people.detail.children.groupOtherParentUnknown')}</span>
											</span>
										{/if}
									</div>
									<span
										class={cn(
											'shrink-0 rounded-full bg-brand-card px-3 py-0.5 text-base font-bold',
											isMutedGroup
												? 'border border-brand-border text-brand-muted'
												: 'border-2 border-brand-primary/35 text-brand-primary'
										)}
									>
										{group.rows.length}
									</span>
								</div>
								<div class="bg-brand-card pl-3 sm:pl-4">
									<div
										class={cn(
											'border-l-4',
											isMutedGroup ? 'border-brand-border' : 'border-brand-primary/25'
										)}
									>
										{#each group.rows as row (row.rowId)}
											{@render childRowItem(row, `detail-child-${row.rowId}`)}
										{/each}
									</div>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
						{#each pageState.childRows as row, idx (row.rowId)}
							{@render childRowItem(row, `detail-child-${idx}`)}
						{/each}
					</div>
				{/if}
			</section>
		</div>

		<!-- Centered Cancel & Save Action Row (only shown in Edit Mode; Save enabled only when dirty) -->
		{#if pageState.editMode}
			<div class="flex flex-wrap items-center justify-center gap-3 pt-2">
				<Button
					variant="secondary"
					size="lg"
					onclick={handleCancelEdit}
					disabled={pageState.saving}
					class="min-w-36"
				>
					{i18n.t('common.cancel')}
				</Button>
				<Button type="submit" size="lg" disabled={!pageState.canSave} class="min-w-36">
					<i
						class="bi {pageState.saving ? 'bi-arrow-repeat' : 'bi-check-lg'} text-xl leading-none"
						aria-hidden="true"
					></i>
					<span>
						{pageState.saving ? i18n.t('common.saving') : i18n.t('people.detail.action.save')}
					</span>
				</Button>
			</div>
		{/if}
	</form>
</section>

<!-- Quick Add Modal -->
<Modal
	open={pageState.quickAddTarget !== null}
	onclose={pageState.closeQuickAddModal}
	labelledBy="detail-quick-add-title"
	describedBy="detail-quick-add-subtitle"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div>
			<h2 id="detail-quick-add-title" class="text-2xl font-bold text-brand-ink">
				{i18n.t('people.add.quickAdd.title')}
			</h2>
			<p id="detail-quick-add-subtitle" class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('people.add.quickAdd.subtitle')}
			</p>
		</div>

		{#if pageState.quickAddErrorMessage}
			<Alert icon="bi-exclamation-circle-fill">
				<p>{pageState.quickAddErrorMessage}</p>
			</Alert>
		{/if}

		<form onsubmit={handleQuickAddSubmit} class="flex flex-col gap-4" novalidate>
			<div class="flex flex-col gap-1.5">
				<label for="detail-quick-add-name" class="text-base font-semibold text-brand-ink">
					{i18n.t('people.add.field.fullName')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<input
					id="detail-quick-add-name"
					type="text"
					required
					bind:value={pageState.quickAddFullName}
					disabled={pageState.quickAddSubmitting}
					class={inputClasses(cn(quickAddFieldError('fullName') && 'border-brand-error-border'))}
				/>
				{#if quickAddFieldError('fullName')}
					<p role="alert" class="text-base font-medium text-brand-error-ink">
						{quickAddFieldError('fullName')}
					</p>
				{/if}
			</div>

			<div class="flex flex-col gap-1.5">
				<label for="detail-quick-add-sex" class="text-base font-semibold text-brand-ink">
					{i18n.t('people.add.field.sex')}
					<span class="text-brand-error-ink" aria-hidden="true">*</span>
				</label>
				<select
					id="detail-quick-add-sex"
					required
					bind:value={pageState.quickAddSex}
					disabled={pageState.quickAddSubmitting}
					class={inputClasses(cn(quickAddFieldError('sex') && 'border-brand-error-border'))}
				>
					<option value="">{i18n.t('people.add.field.sexUnspecified')}</option>
					<option value="M">{i18n.t('people.add.field.sexMale')}</option>
					<option value="F">{i18n.t('people.add.field.sexFemale')}</option>
				</select>
				{#if quickAddFieldError('sex')}
					<p role="alert" class="text-base font-medium text-brand-error-ink">
						{quickAddFieldError('sex')}
					</p>
				{/if}
			</div>

			<FlexibleDateInput
				id="detail-quick-add-dob"
				label={i18n.t('people.add.field.dateOfBirth')}
				bind:value={pageState.quickAddDateOfBirth}
				disabled={pageState.quickAddSubmitting}
				error={quickAddFieldError('dateOfBirth')}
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
