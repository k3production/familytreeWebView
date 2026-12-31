<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { TreePageState } from '../tree-state.svelte.js';

	interface Props {
		state: TreePageState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();

	let branchMenuOpen = $state(false);

	const depthOptions = $derived(Array.from({ length: pageState.tree.maxDepth }, (_, i) => i + 1));
	const topBranches = $derived(pageState.topAncestorBranches);

	function handleFullFamilyClick(): void {
		if (topBranches.length === 0) return;
		if (topBranches.length === 1) {
			branchMenuOpen = false;
			pageState.openFullFamily(topBranches[0]);
		} else {
			branchMenuOpen = !branchMenuOpen;
		}
	}

	function handleUpChange(event: Event): void {
		const val = Number((event.currentTarget as HTMLSelectElement).value);
		if (Number.isFinite(val)) {
			pageState.changeDepth(val, pageState.tree.downDepth);
		}
	}

	function handleDownChange(event: Event): void {
		const val = Number((event.currentTarget as HTMLSelectElement).value);
		if (Number.isFinite(val)) {
			pageState.changeDepth(pageState.tree.upDepth, val);
		}
	}
</script>

<div
	role="toolbar"
	aria-label={i18n.t('tree.controls.label')}
	class="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-brand-border bg-brand-card p-3 shadow-xs sm:gap-3 sm:p-4"
>
	<!-- View mode toggle -->
	<div class="flex gap-2" role="group" aria-label={i18n.t('tree.controls.label')}>
		<Button
			variant={pageState.viewMode === 'chart' ? 'primary' : 'secondary'}
			aria-pressed={pageState.viewMode === 'chart'}
			title={i18n.t('tree.controls.viewChart')}
			onclick={() => pageState.setViewMode('chart')}
			class="min-h-12 min-w-12"
		>
			<i class="bi bi-diagram-3 text-xl leading-none" aria-hidden="true"></i>
			<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.viewChart')}</span>
		</Button>
		<Button
			variant={pageState.viewMode === 'fan' ? 'primary' : 'secondary'}
			aria-pressed={pageState.viewMode === 'fan'}
			title={i18n.t('tree.controls.viewFan')}
			onclick={() => pageState.setViewMode('fan')}
			class="min-h-12 min-w-12"
		>
			<i class="bi bi-bullseye text-xl leading-none" aria-hidden="true"></i>
			<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.viewFan')}</span>
		</Button>
		<Button
			variant={pageState.viewMode === 'list' ? 'primary' : 'secondary'}
			aria-pressed={pageState.viewMode === 'list'}
			title={i18n.t('tree.controls.viewList')}
			onclick={() => pageState.setViewMode('list')}
			class="min-h-12 min-w-12"
		>
			<i class="bi bi-list-ul text-xl leading-none" aria-hidden="true"></i>
			<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.viewList')}</span>
		</Button>
	</div>

	{#if topBranches.length > 0}
		<div class="relative">
			<Button
				variant="outline-primary"
				title={i18n.t('tree.controls.fullFamily')}
				aria-expanded={topBranches.length > 1 ? branchMenuOpen : undefined}
				aria-haspopup={topBranches.length > 1 ? 'menu' : undefined}
				onclick={handleFullFamilyClick}
				class="min-h-12 min-w-12"
			>
				<i class="bi bi-people-fill text-xl leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.fullFamily')}</span>
				{#if topBranches.length > 1}
					<i
						class="bi {branchMenuOpen ? 'bi-chevron-up' : 'bi-chevron-down'} text-sm leading-none"
						aria-hidden="true"
					></i>
				{/if}
			</Button>

			{#if branchMenuOpen && topBranches.length > 1}
				<div
					role="menu"
					aria-label={i18n.t('tree.controls.fullFamilyMenu')}
					class="absolute left-0 z-20 mt-2 flex min-w-64 flex-col overflow-hidden rounded-xl border-2 border-brand-border bg-brand-card shadow-lg"
				>
					{#each topBranches as branch (branch.primaryId)}
						<button
							type="button"
							role="menuitem"
							onclick={() => {
								branchMenuOpen = false;
								pageState.openFullFamily(branch);
							}}
							class="flex min-h-12 w-full cursor-pointer items-center gap-2 border-b border-brand-border px-4 py-2.5 text-left text-base font-semibold text-brand-ink last:border-b-0 hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
						>
							<i class="bi bi-people-fill shrink-0 text-brand-primary" aria-hidden="true"></i>
							<span>{branch.label}</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if pageState.viewMode === 'list'}
		<Button
			variant={pageState.legendOpen ? 'primary' : 'secondary'}
			aria-expanded={pageState.legendOpen}
			title={i18n.t('tree.controls.legend')}
			onclick={pageState.toggleLegend}
			class="min-h-12 min-w-12"
		>
			<i class="bi bi-info-circle text-xl leading-none" aria-hidden="true"></i>
			<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.legend')}</span>
		</Button>
	{/if}

	<!-- Depth controls -->
	<div class="flex flex-wrap items-center gap-2 sm:ml-auto sm:gap-3">
		<label class="flex items-center gap-2 text-base font-semibold text-brand-ink">
			<span>{i18n.t('tree.controls.upDepth')}</span>
			<select
				value={pageState.tree.upDepth}
				onchange={handleUpChange}
				aria-label={i18n.t('tree.controls.upDepth')}
				class={inputClasses('min-h-12 w-20 py-1 text-base')}
			>
				{#each depthOptions as depth (depth)}
					<option value={depth}>{depth}</option>
				{/each}
			</select>
		</label>

		<label class="flex items-center gap-2 text-base font-semibold text-brand-ink">
			<span>{i18n.t('tree.controls.downDepth')}</span>
			<select
				value={pageState.tree.downDepth}
				onchange={handleDownChange}
				aria-label={i18n.t('tree.controls.downDepth')}
				class={inputClasses('min-h-12 w-20 py-1 text-base')}
			>
				{#each depthOptions as depth (depth)}
					<option value={depth}>{depth}</option>
				{/each}
			</select>
		</label>
	</div>
</div>
