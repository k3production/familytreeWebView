<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedPersonSummary } from '#lib/types/people.js';
	import type { AddMemberState, RelationshipRole } from '../add-member-state.svelte.js';
	import { formatPersonDisambiguation } from '../validation.js';

	interface Props {
		id: string;
		role: RelationshipRole;
		rowId: string;
		selectedPerson: ProjectedPersonSummary | null;
		isQuickAdded: boolean;
		disabled: boolean;
		state: AddMemberState;
		onselect: (person: ProjectedPersonSummary | null) => void;
		onopenQuickAdd: (initialQuery: string) => void;
		debounceMs?: number;
	}

	let {
		id,
		role,
		rowId,
		selectedPerson,
		isQuickAdded,
		disabled,
		state: pageState,
		onselect,
		onopenQuickAdd,
		debounceMs = 250
	}: Props = $props();

	const i18n = getI18nContext();

	let query = $state('');
	let results = $state<ProjectedPersonSummary[]>([]);
	let searching = $state(false);
	let searchDone = $state(false);
	let searchError = $state(false);
	let dropdownOpen = $state(false);
	let debounceTimer: ReturnType<typeof setTimeout> | null = null;
	let requestSeq = 0;

	function handleInput(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		query = target.value;
		searchError = false;

		if (debounceTimer) {
			clearTimeout(debounceTimer);
			debounceTimer = null;
		}

		const trimmed = query.trim();
		if (trimmed.length < 2) {
			results = [];
			searching = false;
			searchDone = false;
			dropdownOpen = false;
			return;
		}

		dropdownOpen = true;
		searching = true;
		searchDone = false;

		const seq = ++requestSeq;
		debounceTimer = setTimeout(() => {
			void (async () => {
				try {
					const found = await pageState.searchPeopleForRow(role, rowId, trimmed);
					if (seq === requestSeq) {
						results = found;
						searchDone = true;
						searching = false;
					}
				} catch {
					if (seq === requestSeq) {
						results = [];
						searchError = true;
						searchDone = true;
						searching = false;
					}
				}
			})();
		}, debounceMs);
	}

	function cancelPendingSearch(): void {
		if (debounceTimer) {
			clearTimeout(debounceTimer);
			debounceTimer = null;
		}
		requestSeq += 1;
		searching = false;
	}

	onDestroy(() => {
		cancelPendingSearch();
	});

	function handlePick(person: ProjectedPersonSummary): void {
		cancelPendingSearch();
		query = '';
		results = [];
		dropdownOpen = false;
		searchDone = false;
		searchError = false;
		onselect(person);
	}

	function handleClear(): void {
		cancelPendingSearch();
		query = '';
		results = [];
		dropdownOpen = false;
		searchDone = false;
		searchError = false;
		onselect(null);
	}

	function handleQuickAddClick(): void {
		const initial = query.trim();
		cancelPendingSearch();
		query = '';
		results = [];
		dropdownOpen = false;
		searchDone = false;
		searchError = false;
		onopenQuickAdd(initial);
	}
</script>

{#if selectedPerson}
	{@const details = formatPersonDisambiguation(selectedPerson, i18n.t('common.aboutYearPrefix'))}
	<div
		class="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-brand-primary bg-brand-surface px-3 py-2"
	>
		<div class="min-w-0 flex-1">
			<div class="flex flex-wrap items-center gap-2">
				<span class="font-semibold text-brand-ink">{selectedPerson.fullName}</span>
				{#if isQuickAdded}
					<span class="rounded-md bg-brand-primary px-2 py-0.5 text-sm font-semibold text-white">
						{i18n.t('people.add.rel.quickAddedBadge')}
					</span>
				{/if}
			</div>
			{#if details}
				<p class="text-base text-brand-muted">{details}</p>
			{/if}
		</div>

		{#if !disabled}
			<Button
				variant="ghost"
				size="icon"
				onclick={handleClear}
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
			{id}
			type="search"
			value={query}
			oninput={handleInput}
			{disabled}
			autocomplete="off"
			placeholder={i18n.t('people.add.rel.searchPlaceholder')}
			aria-label={i18n.t('people.add.rel.personColumn')}
			class={inputClasses('px-3 py-2')}
		/>

		{#if dropdownOpen && !disabled}
			<div
				class="mt-1.5 rounded-xl border-2 border-brand-border bg-brand-card p-2 shadow-lg"
				role="region"
				aria-live="polite"
			>
				{#if searching}
					<p class="px-3 py-2 text-base text-brand-muted">
						{i18n.t('people.add.rel.searching')}
					</p>
				{:else if searchError}
					<p role="alert" class="px-3 py-2 text-base font-medium text-brand-error-ink">
						{i18n.t('people.add.error.searchFailed')}
					</p>
				{:else if results.length > 0}
					<ul class="flex flex-col gap-1" role="listbox">
						{#each results as person (person.id)}
							{@const details = formatPersonDisambiguation(
								person,
								i18n.t('common.aboutYearPrefix')
							)}
							<li>
								<button
									type="button"
									onclick={() => handlePick(person)}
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
						<Button variant="outline-primary" fullWidth onclick={handleQuickAddClick}>
							<i class="bi bi-person-plus text-lg leading-none" aria-hidden="true"></i>
							<span>{i18n.t('people.add.rel.addPersonButton')}</span>
						</Button>
					</div>
				{:else if searchDone}
					<div class="flex flex-col gap-2 px-2 py-2">
						<p class="text-base text-brand-muted">{i18n.t('people.add.rel.noResults')}</p>
						<Button variant="outline-primary" fullWidth onclick={handleQuickAddClick}>
							<i class="bi bi-person-plus text-lg leading-none" aria-hidden="true"></i>
							<span>{i18n.t('people.add.rel.addPersonButton')}</span>
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}
