<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PartnershipStatus } from '#lib/types/api.js';
	import type { ProjectedTreeNode } from '#lib/types/tree.js';
	import type { TreePageState } from '../tree-state.svelte.js';
	import {
		formatGenerationLabel,
		generationColorVar,
		generationPatternClass
	} from '../tree-visuals.js';

	interface Props {
		state: TreePageState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();

	const rootNode = $derived(pageState.rootNode);
	const rootParents = $derived(rootNode ? pageState.getParents(rootNode.id) : []);
	const rootPartnerGroups = $derived(rootNode ? pageState.getPartnerGroups(rootNode.id) : []);

	// Track toggled partner groups (expanded by default) and distant generations (>2 collapsed by default)
	const collapsedPartnerKeys = new SvelteSet<string>();
	const toggledGenerationOffsets = new SvelteSet<number>();

	function togglePartnerGroup(key: string): void {
		if (collapsedPartnerKeys.has(key)) {
			collapsedPartnerKeys.delete(key);
		} else {
			collapsedPartnerKeys.add(key);
		}
	}

	function isGenerationExpanded(offset: number): boolean {
		const defaultExpanded = Math.abs(offset) <= 2;
		return toggledGenerationOffsets.has(offset) ? !defaultExpanded : defaultExpanded;
	}

	function toggleGeneration(offset: number): void {
		if (toggledGenerationOffsets.has(offset)) {
			toggledGenerationOffsets.delete(offset);
		} else {
			toggledGenerationOffsets.add(offset);
		}
	}

	function sexIconClass(sex: ProjectedTreeNode['sex']): string {
		if (sex === 'M') return 'bi-gender-male';
		if (sex === 'F') return 'bi-gender-female';
		return 'bi-question-circle';
	}

	function cardShapeClass(sex: ProjectedTreeNode['sex']): string {
		if (sex === 'M') return 'rounded-sm border-sex-male-border bg-sex-male-bg';
		if (sex === 'F') return 'rounded-2xl border-sex-female-border bg-sex-female-bg';
		return 'rounded-lg border-dashed border-brand-muted bg-brand-card';
	}

	function avatarToneClass(sex: ProjectedTreeNode['sex']): string {
		if (sex === 'M') return 'bg-sex-male-avatar text-sex-male-border';
		if (sex === 'F') return 'bg-sex-female-avatar text-sex-female-border';
		return 'bg-brand-surface text-brand-muted';
	}
</script>

{#snippet personRow(person: ProjectedTreeNode, subtitle?: string, isSpouse = false)}
	{@const isFocused = person.id === pageState.focusPersonId}
	<div
		class="flex flex-wrap items-center justify-between gap-3 border-2 p-3 sm:p-4 {cardShapeClass(
			person.sex
		)} {isSpouse ? 'border-dashed bg-brand-card/90' : ''} {isFocused
			? 'ring-4 ring-brand-primary/35'
			: ''}"
	>
		<div class="flex min-w-0 flex-1 items-center gap-3">
			<div
				class="flex shrink-0 items-center justify-center rounded-full {isSpouse
					? 'size-9 text-lg'
					: 'size-11 text-xl'} {avatarToneClass(person.sex)}"
				aria-hidden="true"
			>
				<i class="bi bi-person-fill"></i>
			</div>
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2">
					<span class="text-lg {isSpouse ? 'font-semibold' : 'font-bold'} text-brand-ink">
						{person.fullName}
					</span>
					<i class="bi {sexIconClass(person.sex)} text-base text-brand-muted" aria-hidden="true"
					></i>
					{#if person.isDeceased}
						<span class="font-bold text-brand-ink" aria-hidden="true">†</span>
						<span class="sr-only">{i18n.t('tree.card.deceased')}</span>
					{/if}
				</div>
				{#if subtitle}
					<p class="text-base text-brand-muted">{subtitle}</p>
				{/if}
			</div>
		</div>

		<div class="flex shrink-0 gap-2">
			{#if person.id !== pageState.tree.rootPersonId}
				<Button
					variant="secondary"
					title={i18n.t('tree.panel.centerHere')}
					onclick={() => pageState.centerOnPerson(person.id)}
					class="min-h-12 min-w-12"
				>
					<i class="bi bi-crosshair text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.center')}</span>
				</Button>
			{/if}
			<a
				href={resolve('/(app)/people/[id]', { id: person.id })}
				title={i18n.t('tree.panel.openProfile')}
				class={linkButtonClasses({ variant: 'secondary', size: 'md' })}
			>
				<i class="bi bi-person-vcard text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('people.search.openProfile')}</span>
			</a>
		</div>
	</div>
{/snippet}

{#snippet spouseRow(spouse: ProjectedTreeNode, status: PartnershipStatus, partnerName: string)}
	{@const isEx = status === 'EX_SPOUSE'}
	{@const badgeText = `${isEx ? i18n.t('tree.list.exSpouseOf') : i18n.t('tree.list.spouseOf')} ${partnerName}`}
	<div
		role="group"
		aria-label={`${spouse.fullName}, ${badgeText}`}
		class="ml-5 flex flex-col gap-2 border-l-4 border-dashed border-brand-border pl-3 sm:ml-10 sm:pl-5"
	>
		<span
			class="inline-flex w-fit max-w-full items-center gap-2 rounded-full border-2 px-3 py-1 text-base font-semibold text-brand-ink {isEx
				? 'border-dashed border-brand-error-border bg-brand-error-bg'
				: 'border-brand-border bg-brand-surface'}"
		>
			<i
				class="bi {isEx
					? 'bi-heartbreak-fill text-brand-error-border'
					: 'bi-heart-fill text-brand-primary'}"
				aria-hidden="true"
			></i>
			<span>{badgeText}</span>
		</span>
		{@render personRow(spouse, undefined, true)}
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	{#if rootNode}
		<!-- Focused Person Linear Summary: Parents -> Centered Person -> Partnerships & Children -->
		<section
			aria-labelledby="tree-list-focus-heading"
			class="flex flex-col gap-5 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:p-6"
		>
			<div class="flex flex-col gap-2">
				<h2 id="tree-list-focus-heading" class="text-xl font-bold text-brand-ink">
					{i18n.t('tree.list.parentsHeading')}
				</h2>
				{#if rootParents.length === 0}
					<p class="text-base text-brand-muted">{i18n.t('tree.list.noParents')}</p>
				{:else}
					<div class="flex flex-col gap-3">
						{#each rootParents as parent (parent.id)}
							{@render personRow(parent)}
						{/each}
					</div>
				{/if}
			</div>

			<div class="border-t-2 border-brand-border pt-4">
				<div
					class="mb-2 h-2.5 w-full rounded-full {generationPatternClass(rootNode.generationOffset)}"
					style="background-color: {generationColorVar(rootNode.generationOffset)};"
				></div>
				<div class="ring-4 ring-brand-primary/30 {cardShapeClass(rootNode.sex)}">
					{@render personRow(rootNode, i18n.t('tree.gen.root'))}
				</div>
			</div>

			<div class="flex flex-col gap-4 border-t-2 border-brand-border pt-4">
				<h2 class="text-xl font-bold text-brand-ink">
					{i18n.t('tree.list.partnershipsHeading')}
				</h2>

				{#if rootPartnerGroups.length === 0}
					<p class="text-base text-brand-muted">{i18n.t('tree.list.noPartnerships')}</p>
				{:else}
					{#each rootPartnerGroups as group (group.key)}
						{@const isExpanded = !collapsedPartnerKeys.has(group.key)}
						<div
							class="flex flex-col gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4"
						>
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div class="min-w-0 flex-1">
									{#if group.partner}
										{@render personRow(
											group.partner,
											group.status === 'EX_SPOUSE'
												? i18n.t('tree.list.statusExSpouse')
												: i18n.t('tree.list.statusSpouse'),
											pageState.lineageInfo.roleById.get(group.partner.id) === 'spouse'
										)}
									{:else}
										<p class="text-lg font-semibold text-brand-muted">
											{i18n.t('tree.list.otherParentUnknown')}
										</p>
									{/if}
								</div>
							</div>

							{#if group.children.length > 0}
								<div class="flex items-center justify-between gap-2 pt-1">
									<span class="text-base font-semibold text-brand-ink">
										{i18n.t('tree.list.childrenCount')} ({group.children.length})
									</span>
									<Button
										variant="secondary"
										onclick={() => togglePartnerGroup(group.key)}
										aria-expanded={isExpanded}
										class="min-h-12"
									>
										<i
											class="bi {isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'} text-lg"
											aria-hidden="true"
										></i>
										<span>
											{isExpanded ? i18n.t('tree.list.collapse') : i18n.t('tree.list.expand')}
										</span>
									</Button>
								</div>

								{#if isExpanded}
									<ol class="flex flex-col gap-2">
										{#each group.children as child, idx (child.id)}
											<li>
												{@render personRow(
													child,
													`${idx + 1} ${i18n.t('tree.list.childPosition')} ${group.children.length}`
												)}
											</li>
										{/each}
									</ol>
								{/if}
							{/if}
						</div>
					{/each}
				{/if}
			</div>
		</section>
	{/if}

	<!-- All Generations Section (generations >2 levels away collapsed by default) -->
	<section
		aria-labelledby="tree-list-gens-heading"
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:p-6"
	>
		<h2 id="tree-list-gens-heading" class="text-xl font-bold text-brand-ink">
			{i18n.t('tree.list.heading')}
		</h2>

		{#each pageState.lineageGenerationOffsets as offset (offset)}
			{@const members = pageState.lineageEntriesByGeneration.get(offset) ?? []}
			{@const memberCount = members.reduce((sum, m) => sum + 1 + m.spouses.length, 0)}
			{@const expanded = isGenerationExpanded(offset)}
			<div class="overflow-hidden rounded-xl border-2 border-brand-border">
				<div
					class="h-2.5 w-full {generationPatternClass(offset)}"
					style="background-color: {generationColorVar(offset)};"
				></div>
				<button
					type="button"
					onclick={() => toggleGeneration(offset)}
					aria-expanded={expanded}
					class="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 bg-brand-surface px-4 py-3 text-left text-lg font-bold text-brand-ink hover:bg-brand-primary/10 focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
				>
					<span>
						{formatGenerationLabel(offset, (k) => i18n.t(k))} ({memberCount})
					</span>
					<i class="bi {expanded ? 'bi-chevron-up' : 'bi-chevron-down'} text-xl" aria-hidden="true"
					></i>
				</button>

				{#if expanded}
					<div class="flex flex-col gap-2 bg-brand-card p-3 sm:p-4">
						{#each members as member (member.person.id)}
							{@render personRow(member.person)}
							{#each member.spouses as spouse (spouse.person.id)}
								{@render spouseRow(spouse.person, spouse.entry.status, member.person.fullName)}
							{/each}
						{/each}
					</div>
				{/if}
			</div>
		{/each}
	</section>
</div>
