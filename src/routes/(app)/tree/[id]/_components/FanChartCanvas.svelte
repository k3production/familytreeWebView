<script lang="ts">
	import { onDestroy } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedFamilyTree } from '#lib/types/tree.js';
	import { cn } from '#lib/utils/cn.js';
	import {
		computeFanChartLayout,
		type FanChartLayout,
		type FanWedge
	} from '../fan-chart-layout.js';
	import { formatGenerationLabel, generationColorVar } from '../tree-visuals.js';
	import TreeFindControl from './TreeFindControl.svelte';

	interface Props {
		tree: ProjectedFamilyTree;
		focusPersonId?: string | null;
		selectedPersonId?: string | null;
		legendOpen?: boolean;
		fullscreen?: boolean;
		onselect: (personId: string) => void;
		onjump?: (personId: string) => void;
		ontogglelegend?: () => void;
		ontogglefullscreen?: () => void;
	}

	let {
		tree,
		focusPersonId = null,
		selectedPersonId = null,
		legendOpen = false,
		fullscreen = false,
		onselect,
		onjump,
		ontogglelegend,
		ontogglefullscreen
	}: Props = $props();

	const i18n = getI18nContext();

	const layout = $derived.by(() => computeFanChartLayout(tree));
	const viewRadius = $derived(Math.max(layout.maxRadius + 36, 220));
	const viewSize = $derived(viewRadius * 2);

	let scale = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let dragging = $state(false);
	let dragStartX = 0;
	let dragStartY = 0;
	let dragOriginPanX = 0;
	let dragOriginPanY = 0;
	let dragMoved = false;

	let hoveredPersonId = $state<string | null>(null);
	let toolsOpen = $state(false);
	let findOpen = $state(false);
	let svgEl = $state<SVGSVGElement | null>(null);

	const activeHighlightId = $derived(hoveredPersonId ?? selectedPersonId);

	const highlightedPathIds = $derived.by(() => {
		const set = new SvelteSet<string>();
		if (!activeHighlightId) return set;
		set.add(activeHighlightId);
		const wedge =
			layout.wedges.find((w) => w.person.id === activeHighlightId && !w.isDuplicate) ??
			layout.wedges.find((w) => w.person.id === activeHighlightId);
		if (wedge) {
			for (const ancId of wedge.ancestorIds) {
				set.add(ancId);
			}
		}
		return set;
	});

	const hasActiveHighlight = $derived(highlightedPathIds.size > 0);

	export function zoomIn(): void {
		scale = Math.min(scale * 1.25, 12);
	}

	export function zoomOut(): void {
		scale = Math.max(scale * 0.8, 0.4);
	}

	export function centerMain(): void {
		scale = 1;
		panX = 0;
		panY = 0;
	}

	export function fitAll(): void {
		scale = 1;
		panX = 0;
		panY = 0;
	}

	export function exportPdfLayout(): FanChartLayout {
		return layout;
	}

	export function panToPerson(personId: string): void {
		if (personId === tree.rootPersonId) {
			centerMain();
			return;
		}
		const wedge =
			layout.wedges.find((w) => w.person.id === personId && !w.isDuplicate) ??
			layout.wedges.find((w) => w.person.id === personId);
		if (!wedge) return;

		const targetScale = Math.max(scale, 2.2);
		scale = Math.min(targetScale, 12);
		panX = -wedge.centerX * scale;
		panY = -wedge.centerY * scale;
	}

	function handleJump(personId: string): void {
		if (onjump) {
			onjump(personId);
		} else {
			onselect(personId);
			panToPerson(personId);
		}
	}

	function handleWheel(event: WheelEvent): void {
		event.preventDefault();
		const factor = event.deltaY < 0 ? 1.15 : 0.87;
		scale = Math.min(Math.max(scale * factor, 0.4), 12);
	}

	function handlePointerDown(event: PointerEvent): void {
		if (event.button !== 0) return;
		dragging = true;
		dragMoved = false;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragOriginPanX = panX;
		dragOriginPanY = panY;
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!dragging || !svgEl) return;
		const dx = event.clientX - dragStartX;
		const dy = event.clientY - dragStartY;
		if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
			dragMoved = true;
		}
		const rect = svgEl.getBoundingClientRect();
		const unitsPerPx = viewSize / Math.max(Math.min(rect.width, rect.height), 1);
		panX = dragOriginPanX + dx * unitsPerPx;
		panY = dragOriginPanY + dy * unitsPerPx;
	}

	function handlePointerUp(): void {
		dragging = false;
	}

	function handleSelectPerson(personId: string): void {
		if (dragMoved) return;
		onselect(personId);
	}

	function handleWedgeKeydown(event: KeyboardEvent, personId: string): void {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onselect(personId);
		}
	}

	function wedgeAriaLabel(wedge: FanWedge): string {
		const parts = [
			wedge.person.fullName,
			formatGenerationLabel(wedge.person.generationOffset, (k) => i18n.t(k)),
			wedge.person.sex === 'M'
				? i18n.t('tree.card.sexMale')
				: wedge.person.sex === 'F'
					? i18n.t('tree.card.sexFemale')
					: i18n.t('tree.card.sexUnknown'),
			wedge.person.isDeceased ? i18n.t('tree.card.deceased') : '',
			wedge.spouses.length > 0
				? `${i18n.t('tree.fan.centerSpousePrefix')}: ${wedge.spouses.map((s) => s.fullName).join(', ')}`
				: '',
			wedge.isDuplicate ? i18n.t('tree.card.duplicate') : ''
		].filter(Boolean);
		return parts.join(', ');
	}

	$effect(() => {
		if (!fullscreen || typeof document === 'undefined') return;
		toolsOpen = false;
		findOpen = false;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});

	onDestroy(() => {
		dragging = false;
	});
</script>

<div
	class={cn(
		'overflow-hidden bg-brand-surface select-none',
		fullscreen
			? 'fixed inset-0 z-50 h-dvh w-screen rounded-none border-0'
			: 'relative h-[calc(100dvh-14rem)] min-h-[380px] w-full flex-1 rounded-2xl border-2 border-brand-border shadow-xs lg:h-[calc(100dvh-13rem)] lg:min-h-[460px]'
	)}
>
	<!-- Top-right chart controls: Find, Full Screen, and collapsible Chart Tools -->
	<div class="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
		{#if fullscreen}
			{#if ontogglefullscreen}
				<Button
					variant="secondary"
					aria-label={i18n.t('tree.controls.exitFullscreen')}
					title={i18n.t('tree.controls.exitFullscreen')}
					onclick={ontogglefullscreen}
					class="min-h-12 min-w-12 shadow-md"
				>
					<i class="bi bi-fullscreen-exit text-xl leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.exitFullscreen')}</span>
				</Button>
			{/if}
		{:else}
			<div class="flex items-center gap-2">
				<Button
					variant={findOpen ? 'primary' : 'secondary'}
					aria-expanded={findOpen}
					aria-label={i18n.t('tree.controls.findInTree')}
					title={i18n.t('tree.controls.findInTree')}
					onclick={() => {
						findOpen = !findOpen;
						if (findOpen) toolsOpen = false;
					}}
					class="min-h-12 min-w-12 shadow-md"
				>
					<i class="bi bi-search text-xl leading-none" aria-hidden="true"></i>
				</Button>

				{#if ontogglefullscreen}
					<Button
						variant="secondary"
						aria-label={i18n.t('tree.controls.fullscreen')}
						title={i18n.t('tree.controls.fullscreen')}
						onclick={ontogglefullscreen}
						class="min-h-12 min-w-12 shadow-md"
					>
						<i class="bi bi-arrows-fullscreen text-xl leading-none" aria-hidden="true"></i>
					</Button>
				{/if}

				<Button
					variant={toolsOpen ? 'primary' : 'secondary'}
					aria-expanded={toolsOpen}
					aria-label={i18n.t('tree.controls.chartTools')}
					title={i18n.t('tree.controls.chartTools')}
					onclick={() => {
						toolsOpen = !toolsOpen;
						if (toolsOpen) findOpen = false;
					}}
					class="min-h-12 min-w-12 shadow-md"
				>
					<i
						class="bi {toolsOpen ? 'bi-x-lg' : 'bi-sliders'} text-xl leading-none"
						aria-hidden="true"
					></i>
				</Button>
			</div>

			{#if findOpen}
				<TreeFindControl
					nodes={tree.nodes}
					onclose={() => (findOpen = false)}
					onjump={handleJump}
				/>
			{/if}

			{#if toolsOpen}
				<div
					role="toolbar"
					aria-label={i18n.t('tree.controls.chartTools')}
					class="flex flex-col gap-2 rounded-2xl border-2 border-brand-border bg-brand-card/95 p-2 shadow-lg backdrop-blur-xs"
				>
					<Button
						variant="secondary"
						title={i18n.t('tree.controls.zoomIn')}
						onclick={zoomIn}
						class="min-h-12 min-w-12 justify-start"
					>
						<i class="bi bi-zoom-in text-xl leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.zoomIn')}</span>
					</Button>
					<Button
						variant="secondary"
						title={i18n.t('tree.controls.zoomOut')}
						onclick={zoomOut}
						class="min-h-12 min-w-12 justify-start"
					>
						<i class="bi bi-zoom-out text-xl leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.zoomOut')}</span>
					</Button>
					<Button
						variant="secondary"
						title={i18n.t('tree.controls.center')}
						onclick={centerMain}
						class="min-h-12 min-w-12 justify-start"
					>
						<i class="bi bi-crosshair text-xl leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.center')}</span>
					</Button>
					<Button
						variant="secondary"
						title={i18n.t('tree.controls.fit')}
						onclick={fitAll}
						class="min-h-12 min-w-12 justify-start"
					>
						<i class="bi bi-aspect-ratio text-xl leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.fit')}</span>
					</Button>
					{#if ontogglelegend}
						<Button
							variant={legendOpen ? 'primary' : 'secondary'}
							aria-expanded={legendOpen}
							title={i18n.t('tree.controls.legend')}
							onclick={ontogglelegend}
							class="min-h-12 min-w-12 justify-start"
						>
							<i class="bi bi-info-circle text-xl leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.legend')}</span>
						</Button>
					{/if}
				</div>
			{/if}
		{/if}
	</div>

	{#if layout.centerNode && layout.wedges.length === 0}
		<div class="flex size-full flex-col items-center justify-center gap-2 p-6 text-center">
			<p class="text-xl font-bold text-brand-ink">{layout.centerNode.person.fullName}</p>
			<p class="text-base text-brand-muted">{i18n.t('tree.fan.noDescendants')}</p>
		</div>
	{:else if layout.centerNode}
		{@const center = layout.centerNode}
		{@const centerSelected = selectedPersonId === center.person.id}
		{@const centerLineHeight = 17}
		{@const centerSpouseHeight = 15}
		{@const totalCenterHeight =
			center.nameLines.length * centerLineHeight +
			center.spouseLines.length * centerSpouseHeight +
			(center.spouseLines.length > 0 ? 4 : 0)}
		{@const centerStartY = -totalCenterHeight / 2 + centerLineHeight / 2}
		<svg
			bind:this={svgEl}
			role="img"
			aria-label={i18n.t('tree.fan.ariaLabel')}
			viewBox={`${-viewRadius} ${-viewRadius} ${viewSize} ${viewSize}`}
			onwheel={handleWheel}
			onpointerdown={handlePointerDown}
			onpointermove={handlePointerMove}
			onpointerup={handlePointerUp}
			onpointercancel={handlePointerUp}
			onpointerleave={handlePointerUp}
			class={cn('fan-chart-svg size-full touch-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
		>
			<g transform={`translate(${panX} ${panY}) scale(${scale})`}>
				<!-- Outer descendant rings -->
				{#each layout.wedges as wedge (wedge.key)}
					{@const isSelected = selectedPersonId === wedge.person.id}
					{@const isFocused = focusPersonId === wedge.person.id}
					{@const isOnPath = highlightedPathIds.has(wedge.person.id)}
					{@const dimmed = hasActiveHighlight && !isOnPath}
					<g
						role="button"
						tabindex="0"
						aria-label={wedgeAriaLabel(wedge)}
						onclick={() => handleSelectPerson(wedge.person.id)}
						onkeydown={(e) => handleWedgeKeydown(e, wedge.person.id)}
						onmouseenter={() => (hoveredPersonId = wedge.person.id)}
						onmouseleave={() => (hoveredPersonId = null)}
						class={cn(
							'fan-wedge cursor-pointer focus-visible:outline-hidden',
							dimmed && 'fan-wedge-dimmed',
							isSelected && 'fan-wedge-selected',
							isFocused && 'fan-wedge-focused'
						)}
					>
						<title>{wedgeAriaLabel(wedge)}</title>
						<path
							d={wedge.path}
							fill={generationColorVar(wedge.person.generationOffset)}
							fill-opacity={isSelected || isFocused ? 0.38 : 0.22}
							stroke={isSelected || isFocused
								? 'var(--color-brand-primary)'
								: generationColorVar(wedge.person.generationOffset)}
							stroke-width={isSelected || isFocused ? 3.5 : 1.5}
							stroke-dasharray={isFocused && !isSelected ? '7 4' : undefined}
						/>

						{#if wedge.labelLines.length > 0}
							{@const lineHeight = wedge.labelFontSize * 1.2}
							{@const startOffset = -((wedge.labelLines.length - 1) * lineHeight) / 2}
							<text
								x={wedge.labelX}
								y={wedge.labelY}
								transform={`rotate(${wedge.labelRotation} ${wedge.labelX} ${wedge.labelY})`}
								text-anchor="middle"
								dominant-baseline="central"
								font-size={wedge.labelFontSize}
								class="fan-wedge-label pointer-events-none"
							>
								{#each wedge.labelLines as line, idx (`${wedge.key}-line-${idx}`)}
									<tspan x={wedge.labelX} y={wedge.labelY + startOffset + idx * lineHeight}>
										{line}
									</tspan>
								{/each}
							</text>
						{/if}
					</g>
				{/each}

				<!-- Center root circle -->
				<g
					role="button"
					tabindex="0"
					aria-label={`${center.person.fullName}, ${formatGenerationLabel(center.person.generationOffset, (k) => i18n.t(k))}`}
					onclick={() => handleSelectPerson(center.person.id)}
					onkeydown={(e) => handleWedgeKeydown(e, center.person.id)}
					class="fan-center cursor-pointer focus-visible:outline-hidden"
				>
					<title>{center.person.fullName}</title>
					<circle
						cx="0"
						cy="0"
						r={center.radius}
						fill="var(--color-brand-card)"
						stroke="var(--color-brand-primary)"
						stroke-width={centerSelected ? 5 : 3.5}
					/>
					<text
						x="0"
						y={centerStartY}
						text-anchor="middle"
						dominant-baseline="central"
						class="fan-center-label pointer-events-none"
					>
						{#each center.nameLines as line, idx (`center-name-${idx}`)}
							<tspan x="0" y={centerStartY + idx * centerLineHeight}>{line}</tspan>
						{/each}
					</text>
					{#if center.spouseLines.length > 0}
						{@const spouseStartY = centerStartY + center.nameLines.length * centerLineHeight + 4}
						<text
							x="0"
							y={spouseStartY}
							text-anchor="middle"
							dominant-baseline="central"
							class="fan-center-sublabel pointer-events-none"
						>
							{#each center.spouseLines as line, idx (`center-spouse-${idx}`)}
								<tspan x="0" y={spouseStartY + idx * centerSpouseHeight}>{line}</tspan>
							{/each}
						</text>
					{/if}
				</g>
			</g>
		</svg>
	{/if}
</div>

<style>
	.fan-chart-svg :global(.fan-wedge) {
		transition: opacity 150ms ease;
	}

	.fan-chart-svg :global(.fan-wedge-dimmed) {
		opacity: 0.35;
	}

	.fan-chart-svg :global(.fan-wedge:hover path) {
		fill-opacity: 0.38;
	}

	.fan-chart-svg :global(.fan-wedge:focus-visible path),
	.fan-chart-svg :global(.fan-center:focus-visible circle) {
		stroke: var(--color-brand-primary);
		stroke-width: 4.5px;
	}

	.fan-chart-svg :global(.fan-wedge-label) {
		fill: var(--color-brand-ink);
		font-size: 13px;
		font-weight: 700;
	}

	.fan-chart-svg :global(.fan-center-label) {
		fill: var(--color-brand-ink);
		font-size: 14px;
		font-weight: 800;
	}

	.fan-chart-svg :global(.fan-center-sublabel) {
		fill: var(--color-brand-muted);
		font-size: 12px;
		font-weight: 600;
	}

	@media (prefers-reduced-motion: reduce) {
		.fan-chart-svg :global(.fan-wedge) {
			transition: none;
		}
	}
</style>
