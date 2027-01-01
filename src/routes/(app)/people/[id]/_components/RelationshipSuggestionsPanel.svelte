<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PartnershipStatus } from '#lib/types/api.js';
	import type { ProjectedPersonSummary, RelationshipSuggestion } from '#lib/types/people.js';
	import type { PersonDetailState } from '../person-detail-state.svelte.js';

	interface Props {
		state: PersonDetailState;
	}

	let { state: pageState }: Props = $props();
	const i18n = getI18nContext();

	function reasonPrefixKey(suggestion: RelationshipSuggestion): TranslationKey {
		const isExSpouse = suggestion.reasonPartnerStatus === 'EX_SPOUSE';
		switch (suggestion.reasonKind) {
			case 'CO_PARENT':
				return 'people.detail.suggestions.reason.coParent';
			case 'PARENT_PARTNER':
				return isExSpouse
					? 'people.detail.suggestions.reason.parentExSpouse'
					: 'people.detail.suggestions.reason.parentSpouse';
			case 'PARTNER_CHILD':
				return isExSpouse
					? 'people.detail.suggestions.reason.exPartnerChild'
					: 'people.detail.suggestions.reason.partnerChild';
			case 'PARENTS_UNLINKED':
				return 'people.detail.suggestions.reason.parentsUnlinked';
			case 'CHILD_MISSING_PARTNER_PARENT':
				return isExSpouse
					? 'people.detail.suggestions.reason.childMissingExSpouseParent'
					: 'people.detail.suggestions.reason.childMissingSpouseParent';
		}
	}

	function suggestionErrorText(suggestionId: string): string | null {
		if (pageState.suggestionErrorKeys[suggestionId]) {
			return i18n.t(pageState.suggestionErrorKeys[suggestionId]);
		}
		return pageState.suggestionErrors[suggestionId] ?? null;
	}
</script>

{#snippet personLabel(person: ProjectedPersonSummary)}
	{#if !pageState.editMode && person.id !== pageState.personId}
		<button
			type="button"
			onclick={() => pageState.openRelatedPerson(person)}
			class="cursor-pointer font-bold text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
		>
			{person.fullName}
		</button>
	{:else}
		<span class="font-bold text-brand-ink">{person.fullName}</span>
	{/if}
{/snippet}

{#if pageState.canEditRelationships && pageState.hasActiveFamily && pageState.suggestions.length > 0}
	<section
		aria-labelledby="relationship-suggestions-heading"
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-primary/40 bg-brand-surface p-5 shadow-xs sm:p-6"
	>
		<div class="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2.5">
					<i
						class="bi bi-lightbulb-fill shrink-0 text-xl leading-none text-brand-primary"
						aria-hidden="true"
					></i>
					<h2 id="relationship-suggestions-heading" class="text-xl font-bold text-brand-ink">
						{i18n.t('people.detail.suggestions.heading')}
					</h2>
					<span
						class="rounded-full bg-brand-primary px-2.5 py-0.5 text-base font-bold text-white"
						aria-label={String(pageState.suggestions.length)}
					>
						{pageState.suggestions.length}
					</span>
				</div>
				<p class="mt-1 text-base leading-relaxed text-brand-muted">
					{i18n.t('people.detail.suggestions.subtitle')}
				</p>
			</div>

			{#if pageState.suggestions.length > 1}
				<div class="flex flex-wrap items-center gap-2">
					{#if pageState.unambiguousSuggestionCount > 1}
						<Button
							variant="primary"
							onclick={pageState.acceptAllSuggestions}
							disabled={pageState.applyingAllSuggestions || pageState.saving}
							title={i18n.t('people.detail.suggestions.applyAll')}
						>
							<i class="bi bi-check2-all text-lg leading-none" aria-hidden="true"></i>
							<span>
								{pageState.applyingAllSuggestions
									? i18n.t('people.detail.suggestions.applyingAll')
									: i18n.t('people.detail.suggestions.applyAll')}
							</span>
						</Button>
					{/if}
					<Button
						variant="secondary"
						onclick={pageState.dismissAllSuggestions}
						disabled={pageState.applyingAllSuggestions}
						title={i18n.t('people.detail.suggestions.dismissAll')}
					>
						<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
						<span>{i18n.t('people.detail.suggestions.dismissAll')}</span>
					</Button>
				</div>
			{/if}
		</div>

		<ul class="flex flex-col gap-3">
			{#each pageState.suggestions as suggestion, idx (suggestion.id)}
				{@const isApplying = Boolean(pageState.applyingSuggestionIds[suggestion.id])}
				{@const errText = suggestionErrorText(suggestion.id)}
				<li
					class="flex flex-col gap-4 rounded-xl border-2 border-brand-border bg-brand-card p-4 lg:flex-row lg:items-center lg:justify-between"
				>
					<div class="min-w-0 flex-1 space-y-1.5">
						<div class="flex flex-wrap items-center gap-2 text-lg leading-relaxed text-brand-ink">
							{#if suggestion.kind === 'ADD_PARENT'}
								<span>{i18n.t('people.detail.suggestions.action.addParent.prefix')}</span>
								{@render personLabel(suggestion.sourcePerson)}
								<span>{i18n.t('people.detail.suggestions.action.addParent.middle')}</span>
								{@render personLabel(suggestion.targetPerson)}
							{:else if suggestion.kind === 'ADD_CHILD'}
								<span>{i18n.t('people.detail.suggestions.action.addChild.prefix')}</span>
								{@render personLabel(suggestion.targetPerson)}
								<span>{i18n.t('people.detail.suggestions.action.addChild.middle')}</span>
								{@render personLabel(suggestion.sourcePerson)}
							{:else}
								<span>{i18n.t('people.detail.suggestions.action.addPartner.prefix')}</span>
								{@render personLabel(suggestion.sourcePerson)}
								<span>{i18n.t('people.detail.suggestions.action.addPartner.middle')}</span>
								{@render personLabel(suggestion.targetPerson)}
								<span>{i18n.t('people.detail.suggestions.action.addPartner.suffix')}</span>
							{/if}

							{#if suggestion.scope === 'INDIRECT'}
								<span
									class="rounded-md border border-brand-border bg-brand-surface px-2.5 py-0.5 text-base font-medium text-brand-muted"
								>
									{i18n.t('people.detail.suggestions.indirectBadge')}
								</span>
							{/if}
						</div>

						<p class="text-base leading-relaxed text-brand-muted">
							<span class="font-semibold text-brand-ink">
								{i18n.t('people.detail.suggestions.reasonLabel')}
							</span>
							{i18n.t(reasonPrefixKey(suggestion))}
							{suggestion.reasonContextNames.join(', ')}
						</p>

						{#if errText}
							<p role="alert" class="text-base font-medium text-brand-error-ink">
								{errText}
							</p>
						{/if}
					</div>

					<div class="flex flex-wrap items-center gap-2.5 lg:shrink-0">
						{#if suggestion.kind === 'ADD_PARTNERSHIP'}
							<label for="suggestion-status-{idx}" class="sr-only">
								{i18n.t('people.detail.suggestions.statusLabel')}
							</label>
							<select
								id="suggestion-status-{idx}"
								value={pageState.getSuggestionPartnershipStatus(suggestion)}
								disabled={isApplying || pageState.applyingAllSuggestions}
								onchange={(e) =>
									pageState.setSuggestionPartnershipStatus(
										suggestion.id,
										e.currentTarget.value as PartnershipStatus
									)}
								class={inputClasses('w-auto min-w-36 px-3 py-2')}
							>
								<option value="SPOUSE">{i18n.t('people.add.rel.status.SPOUSE')}</option>
								<option value="EX_SPOUSE">{i18n.t('people.add.rel.status.EX_SPOUSE')}</option>
							</select>
						{/if}

						<Button
							variant="primary"
							onclick={() => pageState.acceptSuggestion(suggestion.id)}
							disabled={isApplying || pageState.applyingAllSuggestions || pageState.saving}
							aria-label={i18n.t('people.detail.suggestions.accept')}
							title={i18n.t('people.detail.suggestions.accept')}
						>
							<i
								class="bi {isApplying ? 'bi-arrow-repeat' : 'bi-plus-lg'} text-lg leading-none"
								aria-hidden="true"
							></i>
							<span class="sr-only sm:not-sr-only">
								{isApplying
									? i18n.t('people.detail.suggestions.accepting')
									: i18n.t('people.detail.suggestions.accept')}
							</span>
						</Button>

						<Button
							variant="secondary"
							onclick={() => pageState.dismissSuggestion(suggestion.id)}
							disabled={isApplying || pageState.applyingAllSuggestions}
							aria-label={i18n.t('people.detail.suggestions.dismiss')}
							title={i18n.t('people.detail.suggestions.dismiss')}
						>
							<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">
								{i18n.t('people.detail.suggestions.dismiss')}
							</span>
						</Button>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}
