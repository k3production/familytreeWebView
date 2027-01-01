<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import {
		exportFamilyChartToPdf,
		exportFanChartToPdf,
		type ChartPdfSnapshot
	} from '../chart-pdf-export.js';
	import type { FanChartLayout } from '../fan-chart-layout.js';
	import type { TreePageState } from '../tree-state.svelte.js';
	import FamilyChartCanvas from './FamilyChartCanvas.svelte';
	import FanChartCanvas from './FanChartCanvas.svelte';
	import GenerationLegend from './GenerationLegend.svelte';
	import PersonQuickPanel from './PersonQuickPanel.svelte';
	import TreeControls from './TreeControls.svelte';
	import TreeListView from './TreeListView.svelte';

	interface Props {
		state: TreePageState;
		onPrintClassic?: () => Promise<void> | void;
		onExportChartPdf?: () => Promise<void> | void;
	}

	let { state: pageState, onPrintClassic, onExportChartPdf }: Props = $props();

	const i18n = getI18nContext();

	interface FamilyChartCanvasHandle {
		panToPerson: (personId: string) => void;
		exportPdfSnapshot: () => ChartPdfSnapshot | null;
	}

	interface FanChartCanvasHandle {
		panToPerson: (personId: string) => void;
		exportPdfLayout: () => FanChartLayout;
	}

	let chartCanvas = $state<FamilyChartCanvasHandle | null>(null);
	let fanCanvas = $state<FanChartCanvasHandle | null>(null);
	let printModalOpen = $state(false);
	let printing = $state(false);
	let printErrorKey = $state<TranslationKey | null>(null);

	const profileActionLabel = $derived(
		pageState.fromProfile ? i18n.t('tree.backToProfile') : i18n.t('tree.viewProfile')
	);
	const canExportChart = $derived(pageState.viewMode === 'chart' || pageState.viewMode === 'fan');

	async function handlePrintClassicClick(): Promise<void> {
		if (!onPrintClassic || printing) return;
		printModalOpen = false;
		printing = true;
		printErrorKey = null;
		try {
			await onPrintClassic();
		} catch {
			printErrorKey = 'people.detail.printError';
		} finally {
			printing = false;
		}
	}

	async function handlePrintChartClick(): Promise<void> {
		if (!canExportChart || printing) return;
		printModalOpen = false;
		printing = true;
		printErrorKey = null;
		try {
			if (onExportChartPdf) {
				await onExportChartPdf();
				return;
			}
			const title = i18n.t('tree.heading');
			const subtitle = pageState.rootNode
				? `${i18n.t('tree.centeredOn')}: ${pageState.rootNode.fullName}`
				: undefined;
			if (pageState.viewMode === 'fan') {
				const layout = fanCanvas?.exportPdfLayout();
				if (!layout?.centerNode) {
					throw new Error('Fan chart layout unavailable');
				}
				await exportFanChartToPdf(layout, {
					title,
					subtitle,
					focusPersonId: pageState.focusPersonId
				});
			} else {
				const snapshot = chartCanvas?.exportPdfSnapshot();
				if (!snapshot || snapshot.cards.length === 0) {
					throw new Error('Family chart snapshot unavailable');
				}
				await exportFamilyChartToPdf(snapshot, {
					title,
					subtitle,
					focusPersonId: pageState.focusPersonId
				});
			}
		} catch {
			printErrorKey = 'tree.print.chartError';
		} finally {
			printing = false;
		}
	}

	onMount(() => {
		if (!pageState.focusPersonId || typeof window === 'undefined') return;
		const isLargeViewport = window.matchMedia('(min-width: 768px) and (min-height: 500px)').matches;
		pageState.applyFullFamilyViewportDefault(isLargeViewport);
	});

	async function handleJumpToPerson(personId: string): Promise<void> {
		if (pageState.viewMode === 'fan') {
			pageState.selectPerson(personId);
			fanCanvas?.panToPerson(personId);
			return;
		}
		const expanded = pageState.expandToPerson(personId);
		pageState.selectPerson(personId);
		if (expanded) {
			await tick();
		}
		chartCanvas?.panToPerson(personId);
	}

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
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:p-5 md:flex-row md:items-center md:justify-between"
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

		<div class="flex shrink-0 flex-wrap items-center justify-end gap-2 sm:gap-3">
			<a
				href={resolve('/(app)/people/search')}
				title={i18n.t('common.backToSearch')}
				class={linkButtonClasses({ variant: 'secondary', size: 'md' })}
			>
				<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('common.backToSearch')}</span>
			</a>

			<a
				href={resolve('/(app)/people/[id]', { id: pageState.profileTargetPersonId })}
				title={profileActionLabel}
				class={linkButtonClasses({ variant: 'secondary', size: 'md' })}
			>
				<i class="bi bi-person-vcard text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{profileActionLabel}</span>
			</a>

			<Button
				variant="secondary"
				onclick={() => (printModalOpen = true)}
				disabled={printing}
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
		</div>
	</header>

	{#if printErrorKey}
		<Alert
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={() => (printErrorKey = null)}
		>
			<p>{i18n.t(printErrorKey)}</p>
		</Alert>
	{/if}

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

	{#if pageState.viewMode === 'chart' || pageState.viewMode === 'fan'}
		<div class="flex flex-col gap-4 lg:flex-row lg:items-stretch">
			{#if pageState.viewMode === 'fan'}
				<FanChartCanvas
					bind:this={fanCanvas}
					tree={pageState.tree}
					focusPersonId={pageState.focusPersonId}
					selectedPersonId={pageState.selectedPersonId}
					legendOpen={pageState.legendOpen}
					fullscreen={pageState.chartFullscreen}
					onselect={pageState.selectPerson}
					onjump={handleJumpToPerson}
					ontogglelegend={pageState.toggleLegend}
					ontogglefullscreen={pageState.toggleChartFullscreen}
				/>
			{:else}
				<FamilyChartCanvas
					bind:this={chartCanvas}
					tree={pageState.tree}
					focusPersonId={pageState.focusPersonId}
					selectedPersonId={pageState.selectedPersonId}
					orientation={pageState.chartOrientation}
					accordionMode={pageState.accordionMode}
					collapsedBranchIds={pageState.collapsedBranchIds}
					collapsibleBranchIds={pageState.branchInfo.collapsibleIds}
					descendantCountById={pageState.branchInfo.descendantCountById}
					legendOpen={pageState.legendOpen}
					fullscreen={pageState.chartFullscreen}
					onselect={pageState.selectPerson}
					onjump={handleJumpToPerson}
					ontogglebranch={pageState.toggleBranchCollapse}
					ontoggleaccordion={pageState.toggleAccordionMode}
					oncollapseall={pageState.collapseAllBranches}
					onexpandall={pageState.expandAllBranches}
					ontoggleorientation={pageState.toggleChartOrientation}
					ontogglelegend={pageState.toggleLegend}
					ontogglefullscreen={pageState.toggleChartFullscreen}
				/>
			{/if}

			{#if pageState.selectedPerson}
				{@const selectedId = pageState.selectedPerson.id}
				{@const canCollapse =
					pageState.viewMode === 'chart' && pageState.isBranchCollapsible(selectedId)}
				{@const isCollapsed = pageState.isBranchCollapsed(selectedId)}
				{@const descendantCount = pageState.getDescendantCount(selectedId)}
				{#if pageState.chartFullscreen}
					<div
						class="fixed inset-x-3 bottom-3 z-60 max-h-[75dvh] overflow-y-auto sm:right-4 sm:bottom-4 sm:left-auto sm:w-96"
					>
						<PersonQuickPanel
							person={pageState.selectedPerson}
							isRoot={selectedId === pageState.tree.rootPersonId}
							canCollapseBranch={canCollapse}
							isBranchCollapsed={isCollapsed}
							{descendantCount}
							onclose={pageState.closePanel}
							oncenter={pageState.centerOnPerson}
							ontogglebranch={pageState.toggleBranchCollapse}
						/>
					</div>
				{:else}
					<PersonQuickPanel
						person={pageState.selectedPerson}
						isRoot={selectedId === pageState.tree.rootPersonId}
						canCollapseBranch={canCollapse}
						isBranchCollapsed={isCollapsed}
						{descendantCount}
						onclose={pageState.closePanel}
						oncenter={pageState.centerOnPerson}
						ontogglebranch={pageState.toggleBranchCollapse}
					/>
				{/if}
			{/if}
		</div>
	{:else}
		<TreeListView state={pageState} />
	{/if}
</section>

<Modal
	open={printModalOpen}
	onclose={() => (printModalOpen = false)}
	labelledBy="tree-print-modal-title"
	describedBy="tree-print-modal-desc"
	maxWidth="lg"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div>
			<h2 id="tree-print-modal-title" class="text-2xl font-bold text-brand-ink">
				{i18n.t('tree.print.modalTitle')}
			</h2>
			<p id="tree-print-modal-desc" class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('tree.print.modalDescription')}
			</p>
		</div>

		<div class="flex flex-col gap-3">
			{#if onPrintClassic}
				<button
					type="button"
					onclick={handlePrintClassicClick}
					disabled={printing}
					class="flex min-h-16 w-full cursor-pointer items-start gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4 text-left transition-colors hover:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
				>
					<i
						class="bi bi-file-earmark-pdf mt-0.5 shrink-0 text-2xl leading-none text-brand-primary"
						aria-hidden="true"
					></i>
					<span class="flex min-w-0 flex-col gap-0.5">
						<span class="text-lg font-bold text-brand-ink">
							{i18n.t('tree.print.classicTitle')}
						</span>
						<span class="text-base leading-snug text-brand-muted">
							{i18n.t('tree.print.classicDescription')}
						</span>
					</span>
				</button>
			{/if}

			<button
				type="button"
				onclick={handlePrintChartClick}
				disabled={printing || !canExportChart}
				class="flex min-h-16 w-full cursor-pointer items-start gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4 text-left transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden enabled:hover:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
			>
				<i
					class="bi bi-diagram-3 mt-0.5 shrink-0 text-2xl leading-none text-brand-primary"
					aria-hidden="true"
				></i>
				<span class="flex min-w-0 flex-col gap-0.5">
					<span class="text-lg font-bold text-brand-ink">
						{i18n.t('tree.print.chartTitle')}
					</span>
					<span class="text-base leading-snug text-brand-muted">
						{canExportChart
							? i18n.t('tree.print.chartDescription')
							: i18n.t('tree.print.chartUnavailableInList')}
					</span>
				</span>
			</button>
		</div>

		<div class="flex justify-center pt-1">
			<Button variant="secondary" size="lg" onclick={() => (printModalOpen = false)}>
				{i18n.t('common.cancel')}
			</Button>
		</div>
	</div>
</Modal>
