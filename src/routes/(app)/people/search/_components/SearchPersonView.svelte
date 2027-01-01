<script lang="ts">
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses, linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatPersonDisambiguation } from '../../add/validation.js';
	import type { SearchPersonState } from '../search-person-state.svelte.js';

	interface Props {
		state: SearchPersonState;
		hasAnyFamily?: boolean;
		canCreateFamily?: boolean;
	}

	let { state: pageState, hasAnyFamily = true, canCreateFamily = false }: Props = $props();

	const i18n = getI18nContext();

	const isDisabled = $derived(pageState.searching || !pageState.hasActiveFamily);

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		await pageState.search();
	}
</script>

<section
	aria-labelledby="search-people-heading"
	class="mx-auto flex w-full max-w-5xl flex-col gap-6"
>
	<header class="rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6">
		<h1
			id="search-people-heading"
			class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
		>
			{i18n.t('people.search.heading')}
		</h1>
		<p class="mt-1 text-base leading-relaxed text-brand-muted">
			{i18n.t('people.search.subtitle')}
		</p>
	</header>

	{#if !pageState.hasActiveFamily}
		<Alert icon="bi-exclamation-triangle-fill">
			{#if !hasAnyFamily}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p>{i18n.t('common.noFamilyCreatedNotice')}</p>
					{#if canCreateFamily}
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
				<p>{i18n.t('people.search.familyRequiredNotice')}</p>
			{/if}
		</Alert>
	{/if}

	<form
		onsubmit={handleSubmit}
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
		novalidate
	>
		<div class="flex flex-col gap-2">
			<label for="people-search-query" class="text-base font-semibold text-brand-ink">
				{i18n.t('people.search.inputLabel')}
			</label>
			<div class="flex flex-col gap-3 sm:flex-row">
				<input
					id="people-search-query"
					type="search"
					bind:value={pageState.query}
					disabled={isDisabled}
					autocomplete="off"
					placeholder={i18n.t('people.search.inputPlaceholder')}
					aria-invalid={pageState.validationErrorKey ? 'true' : undefined}
					aria-describedby={pageState.validationErrorKey ? 'people-search-error' : undefined}
					class={inputClasses('flex-1 text-lg')}
				/>
				<div class="flex shrink-0 gap-2">
					<Button type="submit" size="lg" disabled={isDisabled}>
						<i
							class="bi {pageState.searching
								? 'bi-arrow-repeat'
								: 'bi-search'} text-lg leading-none"
							aria-hidden="true"
						></i>
						<span>
							{pageState.searching
								? i18n.t('people.search.searching')
								: i18n.t('people.search.submit')}
						</span>
					</Button>

					{#if pageState.query.trim().length > 0 || pageState.hasSearched}
						<Button
							variant="secondary"
							size="lg"
							onclick={pageState.clear}
							disabled={pageState.searching}
						>
							{i18n.t('people.search.clear')}
						</Button>
					{/if}
				</div>
			</div>
			{#if pageState.validationErrorKey}
				<p id="people-search-error" role="alert" class="text-base font-medium text-brand-error-ink">
					{i18n.t(pageState.validationErrorKey)}
				</p>
			{/if}
		</div>
	</form>

	{#if pageState.errorKey}
		<Alert icon="bi-exclamation-circle-fill">
			<p>{i18n.t(pageState.errorKey)}</p>
		</Alert>
	{/if}

	{#if pageState.results.length > 0}
		<div
			class="flex flex-col gap-3 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-xl font-bold text-brand-ink">
					{i18n.t('people.search.resultsHeading')} ({pageState.results.length})
				</h2>
				{#if pageState.matchedById}
					<span
						class="rounded-lg border-2 border-brand-primary bg-brand-surface px-3 py-1 text-base font-semibold text-brand-primary"
					>
						{i18n.t('people.search.matchedById')}
					</span>
				{/if}
			</div>

			<ul class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
				{#each pageState.results as person (person.id)}
					{@const details = formatPersonDisambiguation(person, i18n.t('common.aboutYearPrefix'))}
					<li
						class="flex items-center gap-2 border-b border-brand-border pr-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface sm:pr-4"
					>
						<button
							type="button"
							onclick={() => pageState.openPerson(person)}
							class="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-brand-primary/10 focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
						>
							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-lg font-bold text-brand-ink">{person.fullName}</span>
									<span
										class="rounded-md border border-brand-border bg-brand-card px-2 py-0.5 text-base font-medium text-brand-muted"
									>
										#{person.id}
									</span>
								</div>
								{#if details}
									<p class="mt-0.5 text-base text-brand-muted">{details}</p>
								{/if}
							</div>

							<span
								class="inline-flex shrink-0 items-center gap-1.5 text-base font-semibold text-brand-primary"
							>
								<span class="sr-only sm:not-sr-only">{i18n.t('people.search.openProfile')}</span>
								<i class="bi bi-chevron-right text-lg leading-none" aria-hidden="true"></i>
							</span>
						</button>

						<Button
							variant="secondary"
							title={i18n.t('people.search.viewTree')}
							aria-label={`${i18n.t('people.search.viewTree')}: ${person.fullName}`}
							onclick={() => pageState.openTree(person)}
							class="min-h-12 min-w-12 shrink-0"
						>
							<i class="bi bi-diagram-3 text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">{i18n.t('people.search.viewTree')}</span>
						</Button>
					</li>
				{/each}
			</ul>
		</div>
	{:else if pageState.showNotFoundPrompt}
		<div
			role="status"
			class="flex flex-col items-center gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-6 text-center shadow-xs sm:p-8"
		>
			<i class="bi bi-person-x text-5xl text-brand-muted" aria-hidden="true"></i>
			<div>
				<h2 class="text-xl font-bold text-brand-ink">
					{i18n.t('people.search.notFoundTitle')}
				</h2>
				<p class="mt-1 text-base leading-relaxed text-brand-muted">
					{i18n.t('people.search.notFoundDescription')}
				</p>
			</div>

			{#if pageState.canAddPerson}
				<Button size="lg" onclick={pageState.goToAddPerson}>
					<i class="bi bi-person-plus text-xl leading-none" aria-hidden="true"></i>
					<span>{i18n.t('people.search.addPersonCta')}</span>
				</Button>
			{/if}
		</div>
	{/if}
</section>
