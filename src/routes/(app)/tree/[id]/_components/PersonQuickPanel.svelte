<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedTreeNode } from '#lib/types/tree.js';
	import { formatFlexibleDateDisplay } from '../../../people/add/validation.js';
	import {
		formatGenerationLabel,
		generationColorVar,
		generationPatternClass
	} from '../tree-visuals.js';

	interface Props {
		person: ProjectedTreeNode;
		isRoot: boolean;
		canCollapseBranch?: boolean;
		isBranchCollapsed?: boolean;
		descendantCount?: number;
		onclose: () => void;
		oncenter: (personId: string) => void;
		ontogglebranch?: (personId: string) => void;
	}

	let {
		person,
		isRoot,
		canCollapseBranch = false,
		isBranchCollapsed = false,
		descendantCount = 0,
		onclose,
		oncenter,
		ontogglebranch
	}: Props = $props();

	const i18n = getI18nContext();

	const sexLabel = $derived(
		person.sex === 'M'
			? i18n.t('tree.card.sexMale')
			: person.sex === 'F'
				? i18n.t('tree.card.sexFemale')
				: i18n.t('tree.card.sexUnknown')
	);

	const sexIcon = $derived(
		person.sex === 'M'
			? 'bi-gender-male'
			: person.sex === 'F'
				? 'bi-gender-female'
				: 'bi-question-circle'
	);

	const generationLabel = $derived(
		formatGenerationLabel(person.generationOffset, (k) => i18n.t(k))
	);
</script>

<aside
	aria-labelledby="tree-quick-panel-title"
	class="flex w-full flex-col overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-md lg:w-88 lg:shrink-0"
>
	<div
		class="h-3 w-full {generationPatternClass(person.generationOffset)}"
		style="background-color: {generationColorVar(person.generationOffset)};"
	></div>

	<div class="flex items-start justify-between gap-3 border-b-2 border-brand-border p-4">
		<div class="flex min-w-0 items-center gap-3">
			<div
				class="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-surface text-2xl text-brand-muted"
				aria-hidden="true"
			>
				<i class="bi bi-person-fill"></i>
			</div>
			<div class="min-w-0">
				<h2 id="tree-quick-panel-title" class="text-xl leading-snug font-bold text-brand-ink">
					{person.fullName}
					{#if person.isDeceased}
						<span aria-hidden="true">†</span>
						<span class="sr-only">{i18n.t('tree.card.deceased')}</span>
					{/if}
				</h2>
				<p class="text-base text-brand-muted">{generationLabel}</p>
			</div>
		</div>

		<Button
			variant="secondary"
			title={i18n.t('tree.panel.close')}
			aria-label={i18n.t('tree.panel.close')}
			onclick={onclose}
			class="min-h-12 min-w-12 shrink-0 px-2"
		>
			<i class="bi bi-x-lg text-lg leading-none" aria-hidden="true"></i>
		</Button>
	</div>

	<dl class="flex flex-col gap-3 p-4 text-base">
		{#if person.alias}
			<div class="flex justify-between gap-2">
				<dt class="font-semibold text-brand-muted">{i18n.t('tree.panel.alias')}</dt>
				<dd class="text-right font-medium text-brand-ink">{person.alias}</dd>
			</div>
		{/if}

		<div class="flex justify-between gap-2">
			<dt class="font-semibold text-brand-muted">{i18n.t('tree.panel.sex')}</dt>
			<dd class="flex items-center gap-1.5 font-medium text-brand-ink">
				<i class="bi {sexIcon}" aria-hidden="true"></i>
				<span>{sexLabel}</span>
			</dd>
		</div>

		{#if person.birthYear}
			<div class="flex justify-between gap-2">
				<dt class="font-semibold text-brand-muted">{i18n.t('tree.panel.birthYear')}</dt>
				<dd class="font-medium text-brand-ink">
					{formatFlexibleDateDisplay(person.birthYear, i18n.t('common.aboutYearPrefix'))}
				</dd>
			</div>
		{/if}

		{#if person.deathYear}
			<div class="flex justify-between gap-2">
				<dt class="font-semibold text-brand-muted">{i18n.t('tree.panel.deathYear')}</dt>
				<dd class="font-medium text-brand-ink">
					{formatFlexibleDateDisplay(person.deathYear, i18n.t('common.aboutYearPrefix'))}
				</dd>
			</div>
		{/if}
	</dl>

	<div class="mt-auto flex flex-col gap-3 border-t-2 border-brand-border p-4">
		{#if !isRoot}
			<Button size="lg" onclick={() => oncenter(person.id)} class="w-full">
				<i class="bi bi-crosshair text-lg leading-none" aria-hidden="true"></i>
				<span>{i18n.t('tree.panel.centerHere')}</span>
			</Button>
		{/if}

		{#if canCollapseBranch && ontogglebranch}
			<Button
				variant="outline-primary"
				size="lg"
				onclick={() => ontogglebranch(person.id)}
				class="w-full"
			>
				<i
					class="bi {isBranchCollapsed
						? 'bi-arrows-angle-expand'
						: 'bi-arrows-angle-contract'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span>
					{isBranchCollapsed
						? `${i18n.t('tree.panel.expandBranch')} (+${descendantCount})`
						: i18n.t('tree.panel.collapseBranch')}
				</span>
			</Button>
		{/if}

		<a
			href={resolve('/(app)/people/[id]', { id: person.id })}
			class={linkButtonClasses({ variant: 'secondary', size: 'lg', fullWidth: true })}
		>
			<i class="bi bi-person-vcard text-lg leading-none" aria-hidden="true"></i>
			<span>{i18n.t('tree.panel.openProfile')}</span>
		</a>
	</div>
</aside>
