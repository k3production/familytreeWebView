<script lang="ts">
	import { tick } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedTreeNode } from '#lib/types/tree.js';
	import { cn } from '#lib/utils/cn.js';
	import { filterTreeNodes } from '../tree-branches.js';
	import { formatGenerationLabel } from '../tree-visuals.js';

	interface Props {
		nodes: readonly ProjectedTreeNode[];
		onclose: () => void;
		onjump: (personId: string) => void;
	}

	let { nodes, onclose, onjump }: Props = $props();

	const i18n = getI18nContext();

	let query = $state('');
	let activeIndex = $state(0);
	let inputEl = $state<HTMLInputElement | null>(null);

	const matches = $derived(filterTreeNodes(nodes, query));
	const clampedActiveIndex = $derived(
		matches.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), matches.length - 1)
	);
	const activeOptionId = $derived(
		clampedActiveIndex >= 0 ? `tree-find-option-${clampedActiveIndex}` : undefined
	);

	$effect(() => {
		const el = inputEl;
		if (!el) return;
		void tick().then(() => {
			el.focus();
		});
	});

	function selectNode(node: ProjectedTreeNode): void {
		onjump(node.id);
		onclose();
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			onclose();
			return;
		}
		if (matches.length === 0) return;

		if (event.key === 'ArrowDown') {
			event.preventDefault();
			activeIndex = (clampedActiveIndex + 1) % matches.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = (clampedActiveIndex - 1 + matches.length) % matches.length;
		} else if (event.key === 'Enter' && clampedActiveIndex >= 0) {
			event.preventDefault();
			selectNode(matches[clampedActiveIndex]);
		}
	}

	function clearQuery(): void {
		query = '';
		activeIndex = 0;
		inputEl?.focus();
	}
</script>

<div
	role="dialog"
	aria-label={i18n.t('tree.controls.findInTree')}
	class="flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 rounded-2xl border-2 border-brand-border bg-brand-card/95 p-3 shadow-lg backdrop-blur-xs"
>
	<div class="flex items-center gap-2">
		<div class="relative flex-1">
			<input
				bind:this={inputEl}
				type="text"
				bind:value={query}
				oninput={() => (activeIndex = 0)}
				onkeydown={handleKeydown}
				role="combobox"
				aria-autocomplete="list"
				aria-expanded={matches.length > 0}
				aria-controls="tree-find-results"
				aria-activedescendant={activeOptionId}
				aria-label={i18n.t('tree.controls.findInTree')}
				placeholder={i18n.t('tree.find.placeholder')}
				class={inputClasses('min-h-12 w-full pr-11 text-base')}
			/>

			{#if query.length > 0}
				<button
					type="button"
					onclick={clearQuery}
					aria-label={i18n.t('tree.find.clear')}
					title={i18n.t('tree.find.clear')}
					class="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-brand-muted hover:bg-brand-surface hover:text-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
				>
					<i class="bi bi-x-circle-fill text-lg leading-none" aria-hidden="true"></i>
				</button>
			{/if}
		</div>

		<Button
			variant="secondary"
			aria-label={i18n.t('tree.find.close')}
			title={i18n.t('tree.find.close')}
			onclick={onclose}
			class="min-h-12 min-w-12 shrink-0 px-2"
		>
			<i class="bi bi-x-lg text-lg leading-none" aria-hidden="true"></i>
		</Button>
	</div>

	{#if query.trim().length === 0}
		<p class="px-1 py-2 text-base text-brand-muted">
			{i18n.t('tree.find.prompt')}
		</p>
	{:else if matches.length === 0}
		<p role="status" class="px-1 py-2 text-base text-brand-muted">
			{i18n.t('tree.find.noMatches')}
		</p>
	{:else}
		<ul
			id="tree-find-results"
			role="listbox"
			aria-label={i18n.t('tree.find.resultsLabel')}
			class="flex max-h-64 flex-col gap-1 overflow-y-auto"
		>
			{#each matches as node, idx (node.id)}
				{@const isActive = idx === clampedActiveIndex}
				<li id={`tree-find-option-${idx}`} role="option" aria-selected={isActive}>
					<button
						type="button"
						onclick={() => selectNode(node)}
						onmouseenter={() => (activeIndex = idx)}
						class={cn(
							'flex min-h-12 w-full cursor-pointer flex-col items-start justify-center rounded-xl px-3 py-2 text-left transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden',
							isActive
								? 'bg-brand-primary/12 text-brand-ink ring-2 ring-brand-primary/40'
								: 'text-brand-ink hover:bg-brand-surface'
						)}
					>
						<span class="text-base leading-snug font-semibold text-brand-ink">
							{node.fullName}
							{#if node.isDeceased}
								<span aria-hidden="true">†</span>
							{/if}
						</span>
						<span class="text-base leading-snug text-brand-muted">
							{#if node.alias}
								<span>{node.alias} · </span>
							{/if}
							<span>{formatGenerationLabel(node.generationOffset, (k) => i18n.t(k))}</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
