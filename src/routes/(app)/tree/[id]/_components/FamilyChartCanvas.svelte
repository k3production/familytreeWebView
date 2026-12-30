<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { Chart } from 'family-chart';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedFamilyTree } from '#lib/types/tree.js';
	import { cn } from '#lib/utils/cn.js';
	import { adaptTreeToFamilyChart, compareFamilyChartChildren } from '../family-chart-adapter.js';
	import {
		formatGenerationLabel,
		generationColorVar,
		generationPatternClass,
		partnershipKey
	} from '../tree-visuals.js';

	interface Props {
		tree: ProjectedFamilyTree;
		focusPersonId?: string | null;
		legendOpen?: boolean;
		fullscreen?: boolean;
		onselect: (personId: string) => void;
		ontogglelegend?: () => void;
		ontogglefullscreen?: () => void;
	}

	let {
		tree,
		focusPersonId = null,
		legendOpen = false,
		fullscreen = false,
		onselect,
		ontogglelegend,
		ontogglefullscreen
	}: Props = $props();

	const i18n = getI18nContext();

	let containerEl = $state<HTMLDivElement | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let toolsOpen = $state(false);

	interface FamilyChartHandlers {
		manualZoom?: (opts: { amount: number; svg: SVGElement; transition_time: number }) => void;
	}

	interface LinkDatum {
		spouse?: boolean;
		source?: { data?: { id?: string } };
		target?: { data?: { id?: string } };
	}

	let chartInstance: Chart | null = null;
	let resizeObserver: ResizeObserver | null = null;
	let resizeFrame = 0;
	let chartHandlers: FamilyChartHandlers | null = null;
	let reducedMotion = false;

	interface CardTreeDatum {
		data: {
			id: string;
			data: Record<string, unknown>;
			main?: boolean;
			to_add?: boolean;
		};
		duplicate?: number;
		spouse?: {
			data?: {
				id?: string;
			};
		};
	}

	interface CardPosDatum {
		x?: number;
		y?: number;
	}

	const SVG_NS = 'http://www.w3.org/2000/svg';
	const CARD_Y_SPACING = 135;
	const ZONE_HALF_HEIGHT = CARD_Y_SPACING / 2;

	function renderZoneBands(container: HTMLElement): void {
		const viewGroup = container.querySelector<SVGGElement>('svg g.view');
		if (!viewGroup) return;

		// Only apply lineage zone bands on the default view (not in Full Family view)
		if (focusPersonId !== null) {
			viewGroup.querySelector<SVGGElement>('g.tree-zone-bands')?.remove();
			return;
		}

		let zoneGroup = viewGroup.querySelector<SVGGElement>('g.tree-zone-bands');
		if (!zoneGroup) {
			zoneGroup = document.createElementNS(SVG_NS, 'g');
			zoneGroup.setAttribute('class', 'tree-zone-bands');
			zoneGroup.setAttribute('pointer-events', 'none');
			zoneGroup.setAttribute('aria-hidden', 'true');
			viewGroup.insertBefore(zoneGroup, viewGroup.firstChild);
		}
		zoneGroup.replaceChildren();

		const cards = container.querySelectorAll<HTMLElement>('.card_cont');
		if (cards.length === 0) return;

		let minX = Number.POSITIVE_INFINITY;
		let maxX = Number.NEGATIVE_INFINITY;
		let minY = Number.POSITIVE_INFINITY;
		let maxY = Number.NEGATIVE_INFINITY;

		cards.forEach((el) => {
			const d = (el as HTMLElement & { __data__?: CardPosDatum }).__data__;
			if (typeof d?.x === 'number' && typeof d?.y === 'number') {
				if (d.x < minX) minX = d.x;
				if (d.x > maxX) maxX = d.x;
				if (d.y < minY) minY = d.y;
				if (d.y > maxY) maxY = d.y;
			}
		});

		if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

		const hasAncestors = minY < -ZONE_HALF_HEIGHT;
		const hasDescendants = maxY > ZONE_HALF_HEIGHT;
		if (!hasAncestors && !hasDescendants) return;

		const padX = 480;
		const padY = 120;
		const x = minX - padX;
		const width = Math.max(maxX - minX + padX * 2, 1200);
		const labelX = minX - 180;

		const addZone = (
			yTop: number,
			yBottom: number,
			fillVar: string,
			labelText: string,
			labelY: number
		) => {
			const rect = document.createElementNS(SVG_NS, 'rect');
			rect.setAttribute('x', String(x));
			rect.setAttribute('y', String(yTop));
			rect.setAttribute('width', String(width));
			rect.setAttribute('height', String(Math.max(0, yBottom - yTop)));
			rect.setAttribute('fill', fillVar);
			zoneGroup.appendChild(rect);

			const label = document.createElementNS(SVG_NS, 'text');
			label.setAttribute('x', String(labelX));
			label.setAttribute('y', String(labelY));
			label.setAttribute('class', 'tree-zone-label');
			label.textContent = labelText;
			zoneGroup.appendChild(label);
		};

		const addDivider = (yPos: number) => {
			const line = document.createElementNS(SVG_NS, 'line');
			line.setAttribute('x1', String(x));
			line.setAttribute('x2', String(x + width));
			line.setAttribute('y1', String(yPos));
			line.setAttribute('y2', String(yPos));
			line.setAttribute('class', 'tree-zone-divider');
			zoneGroup.appendChild(line);
		};

		if (hasAncestors) {
			addZone(
				minY - padY,
				-ZONE_HALF_HEIGHT,
				'var(--color-tree-zone-ancestors)',
				i18n.t('tree.zone.ancestors'),
				-ZONE_HALF_HEIGHT - 14
			);
		}

		addZone(
			-ZONE_HALF_HEIGHT,
			ZONE_HALF_HEIGHT,
			'var(--color-tree-zone-current)',
			i18n.t('tree.zone.current'),
			-ZONE_HALF_HEIGHT + 22
		);

		if (hasDescendants) {
			addZone(
				ZONE_HALF_HEIGHT,
				maxY + padY,
				'var(--color-tree-zone-descendants)',
				i18n.t('tree.zone.descendants'),
				ZONE_HALF_HEIGHT + 24
			);
		}

		if (hasAncestors) addDivider(-ZONE_HALF_HEIGHT);
		if (hasDescendants) addDivider(ZONE_HALF_HEIGHT);
	}

	function getTransitionMs(): number {
		return reducedMotion ? 0 : 250;
	}

	export function zoomIn(): void {
		if (!chartInstance || !chartHandlers?.manualZoom) return;
		chartHandlers.manualZoom({
			amount: 1.25,
			svg: chartInstance.svg,
			transition_time: getTransitionMs()
		});
	}

	export function zoomOut(): void {
		if (!chartInstance || !chartHandlers?.manualZoom) return;
		chartHandlers.manualZoom({
			amount: 0.8,
			svg: chartInstance.svg,
			transition_time: getTransitionMs()
		});
	}

	export function centerMain(): void {
		if (!chartInstance) return;
		chartInstance.updateTree({
			tree_position: 'main_to_middle',
			transition_time: getTransitionMs()
		});
	}

	export function fitAll(): void {
		if (!chartInstance) return;
		chartInstance.updateTree({
			tree_position: 'fit',
			transition_time: getTransitionMs()
		});
	}

	$effect(() => {
		// Re-render imperative SVG zone labels whenever the active language or focus mode changes.
		void i18n.locale;
		void focusPersonId;
		if (!loading && containerEl) {
			renderZoneBands(containerEl);
		}
	});

	$effect(() => {
		if (!fullscreen || typeof document === 'undefined') return;
		toolsOpen = false;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});

	onMount(() => {
		let cancelled = false;
		reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		void (async () => {
			try {
				const f3 = await import('family-chart');
				if (cancelled || !containerEl) return;

				chartHandlers = (f3 as unknown as { handlers?: FamilyChartHandlers }).handlers ?? null;
				const adapted = adaptTreeToFamilyChart(tree);

				const chart = f3
					.createChart(containerEl, adapted.data)
					.setTransitionTime(getTransitionMs())
					.setCardXSpacing(230)
					.setCardYSpacing(135)
					.setOrientationVertical()
					.setSingleParentEmptyCard(true, { label: '?' })
					.setShowSiblingsOfMain(true)
					.setSortChildrenFunction(compareFamilyChartChildren)
					.setDuplicateBranchToggle(true)
					.setAncestryDepth(tree.upDepth)
					.setProgenyDepth(tree.downDepth);

				chart.setAfterUpdate(() => {
					if (!containerEl) return;
					renderZoneBands(containerEl);
					const links = containerEl.querySelectorAll<SVGPathElement>('.links_view path.link');
					links.forEach((pathEl) => {
						const d = (pathEl as SVGPathElement & { __data__?: LinkDatum }).__data__;
						if (!d) return;
						pathEl.classList.remove('tree-link-ex-spouse');
						if (d.spouse && d.source && d.target) {
							const srcId = d.source.data?.id;
							const tgtId = d.target.data?.id;
							if (srcId && tgtId) {
								const edge = adapted.partnershipMap.get(partnershipKey(srcId, tgtId));
								if (edge?.status === 'EX_SPOUSE') {
									pathEl.classList.add('tree-link-ex-spouse');
								}
							}
						}
					});
				});

				const cardHtml = chart.setCardHtml();
				cardHtml
					.setCardDim({ w: 200, h: 80 })
					.setCardInnerHtmlCreator(() => '<div class="card-inner"></div>')
					.setOnCardClick((_e: MouseEvent, d: CardTreeDatum) => {
						if (d?.data?.to_add || !d?.data?.id) return;
						onselect(d.data.id);
					})
					.setOnCardUpdate(function (this: HTMLElement, d: CardTreeDatum) {
						const cardEl = this.querySelector<HTMLElement>('.card-inner');
						if (!cardEl) return;

						// Safe DOM construction using textContent only (zero innerHTML XSS risk)
						cardEl.replaceChildren();

						const info = d.data.data ?? {};
						const isPlaceholder = Boolean(d.data.to_add) || !info.fullName;
						const fullName = isPlaceholder
							? i18n.t('tree.card.unknownParent')
							: String(info.fullName);
						const rawSex = isPlaceholder
							? null
							: ((info.rawSex as 'M' | 'F' | null | undefined) ?? null);
						const genOffset = Number(info.generationOffset ?? 0);
						const isDeceased = !isPlaceholder && Boolean(info.isDeceased);
						const isMain = !isPlaceholder && Boolean(d.data.main);
						const isFocused =
							!isPlaceholder && Boolean(focusPersonId && d.data.id === focusPersonId);
						const isDuplicate = !isPlaceholder && Boolean(d.duplicate);

						// Check if this card is rendered as an EX_SPOUSE partner
						let isExSpouse = false;
						const spouseId = d.spouse?.data?.id;
						if (!isPlaceholder && spouseId && d.data.id) {
							const edge = adapted.partnershipMap.get(partnershipKey(d.data.id, spouseId));
							isExSpouse = edge?.status === 'EX_SPOUSE';
						}

						const root = document.createElement('div');
						root.className = [
							'tree-card',
							rawSex === 'M'
								? 'tree-card-male'
								: rawSex === 'F'
									? 'tree-card-female'
									: 'tree-card-unknown',
							isMain ? 'tree-card-main' : '',
							isFocused ? 'tree-card-focused' : ''
						]
							.filter(Boolean)
							.join(' ');
						root.style.setProperty('--tree-card-gen-color', generationColorVar(genOffset));

						if (!isPlaceholder) {
							root.setAttribute('tabindex', '0');
							root.setAttribute('role', 'button');
							root.addEventListener('keydown', (evt: KeyboardEvent) => {
								if (evt.key === 'Enter' || evt.key === ' ') {
									evt.preventDefault();
									onselect(d.data.id);
								}
							});
						}

						const sexText =
							rawSex === 'M'
								? i18n.t('tree.card.sexMale')
								: rawSex === 'F'
									? i18n.t('tree.card.sexFemale')
									: i18n.t('tree.card.sexUnknown');
						const labelParts = [
							fullName,
							formatGenerationLabel(genOffset, (k) => i18n.t(k)),
							sexText,
							isDeceased ? i18n.t('tree.card.deceased') : '',
							isExSpouse ? i18n.t('tree.card.exSpouse') : '',
							isDuplicate ? i18n.t('tree.card.duplicate') : ''
						].filter(Boolean);
						root.setAttribute('aria-label', labelParts.join(', '));

						const band = document.createElement('div');
						band.className = `tree-card-band ${generationPatternClass(genOffset)}`;
						root.appendChild(band);

						const body = document.createElement('div');
						body.className = 'tree-card-body';

						// Empty person icon placeholder (photos postponed)
						const avatar = document.createElement('div');
						avatar.className = 'tree-card-avatar';
						const personIcon = document.createElement('i');
						personIcon.className = 'bi bi-person-fill';
						personIcon.setAttribute('aria-hidden', 'true');
						avatar.appendChild(personIcon);
						body.appendChild(avatar);

						const nameEl = document.createElement('div');
						nameEl.className = 'tree-card-name';
						nameEl.textContent = isPlaceholder ? '' : fullName;
						body.appendChild(nameEl);

						const icons = document.createElement('div');
						icons.className = 'tree-card-icons';

						const sexIcon = document.createElement('i');
						sexIcon.className =
							rawSex === 'M'
								? 'bi bi-gender-male'
								: rawSex === 'F'
									? 'bi bi-gender-female'
									: 'bi bi-question-circle';
						sexIcon.setAttribute('aria-hidden', 'true');
						icons.appendChild(sexIcon);

						if (isDeceased) {
							const dec = document.createElement('span');
							dec.className = 'tree-icon-deceased';
							dec.textContent = '†';
							dec.setAttribute('aria-hidden', 'true');
							icons.appendChild(dec);
						}

						if (isExSpouse) {
							const exIcon = document.createElement('i');
							exIcon.className = 'bi bi-heartbreak-fill tree-icon-ex-spouse';
							exIcon.setAttribute('aria-hidden', 'true');
							icons.appendChild(exIcon);
						}

						if (isDuplicate) {
							const dupIcon = document.createElement('i');
							dupIcon.className = 'bi bi-link-45deg tree-icon-duplicate';
							dupIcon.setAttribute('aria-hidden', 'true');
							icons.appendChild(dupIcon);
						}

						if (isFocused) {
							const pinIcon = document.createElement('i');
							pinIcon.className = 'bi bi-pin-angle-fill tree-icon-focused';
							pinIcon.setAttribute('aria-hidden', 'true');
							icons.appendChild(pinIcon);
						}

						body.appendChild(icons);
						root.appendChild(body);
						cardEl.appendChild(root);
					});

				chart.updateMainId(adapted.mainId);
				chart.updateTree({ initial: true, tree_position: 'main_to_middle' });
				chartInstance = chart;
				loading = false;

				// Keep the chart sized to its viewport-driven container (rotation, address bar, resize)
				if (typeof ResizeObserver !== 'undefined') {
					let firstObservation = true;
					resizeObserver = new ResizeObserver(() => {
						if (firstObservation) {
							firstObservation = false;
							return;
						}
						cancelAnimationFrame(resizeFrame);
						resizeFrame = requestAnimationFrame(() => {
							chartInstance?.updateTree({ tree_position: 'inherit', transition_time: 0 });
						});
					});
					resizeObserver.observe(containerEl);
				}
			} catch {
				if (!cancelled) {
					loading = false;
					loadError = true;
				}
			}
		})();

		return () => {
			cancelled = true;
		};
	});

	onDestroy(() => {
		resizeObserver?.disconnect();
		resizeObserver = null;
		if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(resizeFrame);
		chartInstance = null;
		chartHandlers = null;
		if (containerEl) {
			// eslint-disable-next-line svelte/no-dom-manipulating
			containerEl.replaceChildren();
		}
	});
</script>

{#if loadError}
	<Alert icon="bi-exclamation-triangle-fill">
		<p>{i18n.t('tree.chart.error')}</p>
	</Alert>
{:else}
	<div
		class={cn(
			'overflow-hidden bg-brand-surface',
			fullscreen
				? 'fixed inset-0 z-50 h-dvh w-screen rounded-none border-0'
				: 'relative h-[calc(100dvh-14rem)] min-h-[420px] w-full flex-1 rounded-2xl border-2 border-brand-border shadow-xs lg:h-auto lg:min-h-[640px]'
		)}
	>
		{#if loading}
			<div
				role="status"
				class="absolute inset-0 z-10 flex items-center justify-center bg-brand-surface/80 text-lg font-semibold text-brand-ink"
			>
				{i18n.t('tree.chart.loading')}
			</div>
		{/if}

		<!-- Top-right chart controls: only Exit Full Screen when in full-screen mode -->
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
						onclick={() => (toolsOpen = !toolsOpen)}
						class="min-h-12 min-w-12 shadow-md"
					>
						<i
							class="bi {toolsOpen ? 'bi-x-lg' : 'bi-sliders'} text-xl leading-none"
							aria-hidden="true"
						></i>
					</Button>
				</div>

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

		<div bind:this={containerEl} class="f3 tree-chart-canvas absolute inset-0 size-full"></div>
	</div>
{/if}

<style>
	.tree-chart-canvas :global(svg path.link) {
		stroke: var(--color-brand-muted) !important;
		stroke-width: 2.5px !important;
	}

	.tree-chart-canvas :global(svg path.link.tree-link-ex-spouse) {
		stroke: var(--color-brand-error-border) !important;
		stroke-dasharray: 8 5 !important;
		stroke-width: 2.5px !important;
	}

	.tree-chart-canvas :global(.tree-zone-divider) {
		stroke: var(--color-tree-zone-divider);
		stroke-width: 1.5px;
		stroke-dasharray: 8 6;
		opacity: 0.7;
	}

	.tree-chart-canvas :global(.tree-zone-label) {
		fill: var(--color-brand-muted);
		font-size: 16px;
		font-weight: 700;
		letter-spacing: 0.02em;
	}

	.tree-chart-canvas :global(.card-inner),
	.tree-chart-canvas :global(.card-body-outline) {
		background: transparent !important;
		box-shadow: none !important;
		border: none !important;
	}

	.tree-chart-canvas :global(.tree-card) {
		width: 200px;
		min-height: 78px;
		background: var(--color-brand-card);
		color: var(--color-brand-ink);
		border: 2.5px solid var(--tree-card-gen-color, var(--color-gen-0));
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		cursor: pointer;
	}

	.tree-chart-canvas :global(.tree-card:focus-visible) {
		outline: 4px solid var(--color-brand-primary);
		outline-offset: 2px;
	}

	.tree-chart-canvas :global(.tree-card-male) {
		border-radius: 3px;
		background: var(--color-sex-male-bg);
		border-color: var(--color-sex-male-border);
	}

	.tree-chart-canvas :global(.tree-card-male .tree-card-avatar) {
		background: var(--color-sex-male-avatar);
		color: var(--color-sex-male-border);
	}

	.tree-chart-canvas :global(.tree-card-female) {
		border-radius: 20px;
		background: var(--color-sex-female-bg);
		border-color: var(--color-sex-female-border);
	}

	.tree-chart-canvas :global(.tree-card-female .tree-card-avatar) {
		background: var(--color-sex-female-avatar);
		color: var(--color-sex-female-border);
	}

	.tree-chart-canvas :global(.tree-card-unknown) {
		border-radius: 10px;
		border-style: dashed;
		border-color: var(--color-brand-muted);
	}

	.tree-chart-canvas :global(.tree-card-main) {
		outline: 4px solid var(--color-brand-primary);
		outline-offset: 2px;
	}

	.tree-chart-canvas :global(.tree-card-focused) {
		outline: 4px dashed var(--color-brand-primary);
		outline-offset: 3px;
	}

	.tree-chart-canvas :global(.tree-card-band) {
		height: 10px;
		width: 100%;
		background-color: var(--tree-card-gen-color, var(--color-gen-0));
	}

	.tree-chart-canvas :global(.tree-card-body) {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
	}

	.tree-chart-canvas :global(.tree-card-avatar) {
		width: 40px;
		height: 40px;
		flex-shrink: 0;
		background: #e2e8f0;
		color: var(--color-brand-muted);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 22px;
		border-radius: 50%;
	}

	.tree-chart-canvas :global(.tree-card-name) {
		font-size: 16px;
		font-weight: 700;
		line-height: 1.25;
		color: var(--color-brand-ink);
		overflow: hidden;
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		flex: 1;
	}

	.tree-chart-canvas :global(.tree-card-icons) {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		font-size: 15px;
		color: var(--color-brand-muted);
		flex-shrink: 0;
	}

	.tree-chart-canvas :global(.tree-icon-deceased) {
		font-weight: 900;
		color: var(--color-brand-ink);
	}

	.tree-chart-canvas :global(.tree-icon-ex-spouse) {
		color: var(--color-brand-error-border);
	}

	.tree-chart-canvas :global(.tree-icon-duplicate) {
		color: var(--color-gen-0);
	}

	.tree-chart-canvas :global(.tree-icon-focused) {
		color: var(--color-brand-primary);
	}
</style>
