<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedPersonSummary } from '#lib/types/people.js';

	interface Props {
		selectedToken: string | null;
		selectedName: string;
		familyId?: number | null;
		disabled?: boolean;
		onselect: (person: { id: string; fullName: string }) => void;
		onclear: () => void;
	}

	let {
		selectedToken,
		selectedName,
		familyId = null,
		disabled = false,
		onselect,
		onclear
	}: Props = $props();

	const i18n = getI18nContext();

	let query = $state('');
	let searching = $state(false);
	let results = $state.raw<ProjectedPersonSummary[]>([]);
	let searchError = $state(false);
	let hasSearched = $state(false);

	let debounceTimer: ReturnType<typeof setTimeout> | null = null;
	let requestSeq = 0;

	function cancelPending(): void {
		if (debounceTimer !== null) {
			clearTimeout(debounceTimer);
			debounceTimer = null;
		}
		requestSeq += 1;
	}

	onDestroy(cancelPending);

	async function runSearch(term: string, seq: number): Promise<void> {
		searching = true;
		searchError = false;
		try {
			const endpoint =
				familyId !== null ? '/settings/users/api/family-persons' : '/people/api/search';
			const requestBody =
				familyId !== null ? { familyId, fullName: term, size: 8 } : { fullName: term, size: 8 };
			const response = await fetch(endpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify(requestBody)
			});
			if (seq !== requestSeq) return;
			if (!response.ok) {
				results = [];
				searchError = true;
				hasSearched = true;
				return;
			}
			const payload = (await response.json()) as { content?: ProjectedPersonSummary[] };
			if (seq !== requestSeq) return;
			results = Array.isArray(payload.content) ? payload.content : [];
			hasSearched = true;
		} catch {
			if (seq !== requestSeq) return;
			results = [];
			searchError = true;
			hasSearched = true;
		} finally {
			if (seq === requestSeq) {
				searching = false;
			}
		}
	}

	function handleInput(event: Event): void {
		const value = (event.currentTarget as HTMLInputElement).value;
		query = value;
		cancelPending();

		const trimmed = value.trim();
		if (trimmed.length < 2) {
			results = [];
			searching = false;
			searchError = false;
			hasSearched = false;
			return;
		}

		const seq = requestSeq;
		debounceTimer = setTimeout(() => {
			debounceTimer = null;
			void runSearch(trimmed, seq);
		}, 250);
	}

	function handlePick(person: ProjectedPersonSummary): void {
		if (!person.urlId) return;
		cancelPending();
		query = '';
		results = [];
		hasSearched = false;
		searchError = false;
		onselect({ id: person.urlId, fullName: person.fullName });
	}

	function handleClear(): void {
		cancelPending();
		query = '';
		results = [];
		hasSearched = false;
		searchError = false;
		onclear();
	}
</script>

<div class="flex flex-col gap-2">
	<label for="user-person-search" class="text-base font-semibold text-brand-ink">
		{i18n.t('users.form.personLabel')}
		<span class="text-brand-error-ink" aria-hidden="true">*</span>
	</label>

	<input type="hidden" name="personToken" value={selectedToken ?? ''} />

	{#if selectedToken}
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-brand-primary bg-brand-surface px-4 py-3"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<i class="bi bi-person-check-fill shrink-0 text-xl text-brand-primary" aria-hidden="true"
				></i>
				<span class="text-lg font-semibold wrap-break-word text-brand-ink">
					{selectedName || i18n.t('users.form.personLinkedFallback')}
				</span>
			</div>
			<Button
				variant="secondary"
				onclick={handleClear}
				{disabled}
				title={i18n.t('users.form.personChange')}
				class="px-3 py-2"
			>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				<span>{i18n.t('users.form.personChange')}</span>
			</Button>
		</div>
	{:else}
		<input
			id="user-person-search"
			type="search"
			value={query}
			oninput={handleInput}
			{disabled}
			autocomplete="off"
			placeholder={i18n.t('users.form.personSearchPlaceholder')}
			class={inputClasses()}
		/>
		<p class="text-base leading-relaxed text-brand-muted">
			{i18n.t('users.form.personHint')}
		</p>

		{#if searching}
			<p
				role="status"
				aria-live="polite"
				class="flex items-center gap-2 text-base text-brand-muted"
			>
				<i
					class="bi bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none"
					aria-hidden="true"
				></i>
				<span>{i18n.t('users.form.personSearching')}</span>
			</p>
		{:else if searchError}
			<p role="alert" class="text-base font-medium text-brand-error-ink">
				{i18n.t('users.form.personSearchError')}
			</p>
		{:else if hasSearched && results.length === 0}
			<p class="text-base text-brand-muted">
				{i18n.t('users.form.personNoResults')}
			</p>
		{:else if results.length > 0}
			<ul
				aria-label={i18n.t('users.form.personResultsLabel')}
				class="max-h-60 divide-y divide-brand-border overflow-y-auto rounded-xl border-2 border-brand-border bg-brand-card"
			>
				{#each results as person (person.id)}
					<li>
						<button
							type="button"
							onclick={() => handlePick(person)}
							class="flex min-h-12 w-full cursor-pointer flex-col items-start gap-0.5 px-4 py-3 text-left transition-colors hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none"
						>
							<span class="text-lg font-semibold text-brand-ink">{person.fullName}</span>
							{#if person.alias || person.dateOfBirth}
								<span class="text-base text-brand-muted">
									{[person.alias, person.dateOfBirth].filter(Boolean).join(' · ')}
								</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>
