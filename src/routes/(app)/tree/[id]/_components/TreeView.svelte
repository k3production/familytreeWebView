<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { TreePageState } from '../tree-state.svelte.js';
	import FamilyChartCanvas from './FamilyChartCanvas.svelte';
	import GenerationLegend from './GenerationLegend.svelte';
	import PersonQuickPanel from './PersonQuickPanel.svelte';
	import TreeControls from './TreeControls.svelte';
	import TreeListView from './TreeListView.svelte';

	interface Props {
		state: TreePageState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (pageState.selectedPerson) {
			pageState.closePanel();
		} else if (pageState.chartFullscreen) {
			pageState.setChartFullscreen(false);
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<section aria-labelledby="family-tree-heading" class="mx-auto flex w-full max-w-7xl flex-col gap-4">
	<header
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:p-5"
	>
		<div class="min-w-0">
			<h1
				id="family-tree-heading"
				class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
			>
				{i18n.t('tree.heading')}
			</h1>
			{#if pageState.rootNode}
				<p class="mt-0.5 text-base text-brand-muted">
					{i18n.t('tree.centeredOn')}:
					<span class="font-semibold text-brand-ink">{pageState.rootNode.fullName}</span>
				</p>
			{/if}
		</div>

		<a
			href={resolve('/(app)/people/search')}
			class={linkButtonClasses({ variant: 'secondary', size: 'md' })}
		>
			<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
			<span>{i18n.t('tree.backToSearch')}</span>
		</a>
	</header>

	<TreeControls state={pageState} />

	{#if pageState.focusNode}
		<div
			role="status"
			class="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-brand-primary bg-tree-zone-current px-4 py-3"
		>
			<p class="text-base font-semibold text-brand-ink">
				<i class="bi bi-pin-angle-fill mr-2 text-brand-primary" aria-hidden="true"></i>
				{i18n.t('tree.focus.banner')}:
				<span class="font-bold">{pageState.focusNode.fullName}</span>
			</p>
			<Button
				variant="secondary"
				onclick={() => pageState.focusNode && pageState.centerOnPerson(pageState.focusNode.id)}
				class="min-h-12"
			>
				<i class="bi bi-crosshair text-lg leading-none" aria-hidden="true"></i>
				<span>{i18n.t('tree.focus.returnToPerson')}</span>
			</Button>
		</div>
	{/if}

	{#if pageState.legendOpen}
		<GenerationLegend
			generationOffsets={pageState.generationOffsets}
			onclose={pageState.toggleLegend}
		/>
	{/if}

	{#if pageState.viewMode === 'chart'}
		<div class="flex flex-col gap-4 lg:flex-row lg:items-stretch">
			<FamilyChartCanvas
				tree={pageState.tree}
				focusPersonId={pageState.focusPersonId}
				legendOpen={pageState.legendOpen}
				fullscreen={pageState.chartFullscreen}
				onselect={pageState.selectPerson}
				ontogglelegend={pageState.toggleLegend}
				ontogglefullscreen={pageState.toggleChartFullscreen}
			/>

			{#if pageState.selectedPerson}
				{#if pageState.chartFullscreen}
					<div
						class="fixed inset-x-3 bottom-3 z-60 max-h-[75dvh] overflow-y-auto sm:right-4 sm:bottom-4 sm:left-auto sm:w-96"
					>
						<PersonQuickPanel
							person={pageState.selectedPerson}
							isRoot={pageState.selectedPerson.id === pageState.tree.rootPersonId}
							onclose={pageState.closePanel}
							oncenter={pageState.centerOnPerson}
						/>
					</div>
				{:else}
					<PersonQuickPanel
						person={pageState.selectedPerson}
						isRoot={pageState.selectedPerson.id === pageState.tree.rootPersonId}
						onclose={pageState.closePanel}
						oncenter={pageState.centerOnPerson}
					/>
				{/if}
			{/if}
		</div>
	{:else}
		<TreeListView state={pageState} />
	{/if}
</section>
