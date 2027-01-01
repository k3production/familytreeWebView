<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { CardHtmlClass, Chart, TreeDatum } from 'family-chart';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedFamilyTree } from '#lib/types/tree.js';
	import { cn } from '#lib/utils/cn.js';
	import { adaptTreeToFamilyChart, compareFamilyChartChildren } from '../family-chart-adapter.js';
	import type { ChartPdfCard, ChartPdfLink, ChartPdfSnapshot } from '../chart-pdf-export.js';
	import { rebalanceMultiSpousePositions } from '../multi-spouse-layout.js';
	import { pruneCollapsedHierarchy, type PrunableHierarchyNode } from '../tree-branches.js';
	import type { ChartOrientation } from '../tree-state.svelte.js';
	import {
		formatGenerationLabel,
		generationColorVar,
		generationPatternClass,
		partnershipKey
	} from '../tree-visuals.js';
	import TreeFindControl from './TreeFindControl.svelte';

	interface Props {
		tree: ProjectedFamilyTree;
		focusPersonId?: string | null;
		selectedPersonId?: string | null;
		orientation?: ChartOrientation;
		accordionMode?: boolean;
		collapsedBranchIds?: ReadonlySet<string>;
		collapsibleBranchIds?: ReadonlySet<string>;
		descendantCountById?: ReadonlyMap<string, number>;
		legendOpen?: boolean;
		fullscreen?: boolean;
		onselect: (personId: string) => void;
		onjump?: (personId: string) => void;
		ontogglebranch?: (personId: string) => void;
		ontoggleaccordion?: () => void;
		oncollapseall?: () => void;
		onexpandall?: () => void;
		ontoggleorientation?: () => void;
		ontogglelegend?: () => void;
		ontogglefullscreen?: () => void;
	}

	let {
		tree,
		focusPersonId = null,
		selectedPersonId = null,
		orientation = 'vertical',
		accordionMode = false,
		collapsedBranchIds = new Set<string>(),
		collapsibleBranchIds = new Set<string>(),
		descendantCountById = new Map<string, number>(),
		legendOpen = false,
		fullscreen = false,
		onselect,
		onjump,
		ontogglebranch,
		ontoggleaccordion,
		oncollapseall,
		onexpandall,
		ontoggleorientation,
		ontogglelegend,
		ontogglefullscreen
	}: Props = $props();

	const i18n = getI18nContext();

	let containerEl = $state<HTMLDivElement | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let toolsOpen = $state(false);
	let findOpen = $state(false);

	interface FamilyChartHandlers {
		manualZoom?: (opts: { amount: number; svg: SVGElement; transition_time: number }) => void;
		cardToMiddle?: (opts: {
			datum: TreeDatum;
			svg: SVGElement;
			svg_dim: DOMRect;
			scale?: number;
			transition_time: number;
		}) => void;
	}

	interface LinkDatum {
		spouse?: boolean;
		source?: { data?: { id?: string } };
		target?: { data?: { id?: string } };
	}

	let chartInstance: Chart | null = null;
	let cardHtmlInstance: CardHtmlClass | null = null;
	let resizeObserver: ResizeObserver | null = null;
	let resizeFrame = 0;
	let chartHandlers: FamilyChartHandlers | null = null;
	let reducedMotion = false;
	let appliedOrientation: ChartOrientation = 'vertical';
	let appliedCollapsedKey = '';

	interface CardTreeDatum {
		data: {
			id: string;
			data: Record<string, unknown>;
			main?: boolean;
			to_add?: boolean;
		};
		is_ancestry?: boolean;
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
	const VERTICAL_CARD_X_SPACING = 270;
	const VERTICAL_CARD_Y_SPACING = 150;
	const HORIZONTAL_CARD_X_SPACING = 300;
	const HORIZONTAL_CARD_Y_SPACING = 128;
	const ZONE_HALF_HEIGHT = VERTICAL_CARD_Y_SPACING / 2;
	const ZONE_HALF_WIDTH = HORIZONTAL_CARD_X_SPACING / 2;

	const hasCollapsibleBranches = $derived(collapsibleBranchIds.size > 0);
	const hasCollapsedBranches = $derived(collapsedBranchIds.size > 0);
	const collapsedKey = $derived([...collapsedBranchIds].sort().join(','));

	function applyOrientationToChart(chart: Chart, mode: ChartOrientation): void {
		if (mode === 'horizontal') {
			chart
				.setOrientationHorizontal()
				.setCardXSpacing(HORIZONTAL_CARD_X_SPACING)
				.setCardYSpacing(HORIZONTAL_CARD_Y_SPACING);
		} else {
			chart
				.setOrientationVertical()
				.setCardXSpacing(VERTICAL_CARD_X_SPACING)
				.setCardYSpacing(VERTICAL_CARD_Y_SPACING);
		}
	}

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

		if (orientation === 'horizontal') {
			const hasAncestors = minX < -ZONE_HALF_WIDTH;
			const hasDescendants = maxX > ZONE_HALF_WIDTH;
			if (!hasAncestors && !hasDescendants) return;

			const padX = 180;
			const padY = 260;
			const y = minY - padY;
			const height = Math.max(maxY - minY + padY * 2, 900);
			const labelY = minY - 80;

			const addVerticalZone = (
				xLeft: number,
				xRight: number,
				fillVar: string,
				labelText: string | null,
				labelX: number,
				anchor: 'start' | 'end'
			) => {
				const rect = document.createElementNS(SVG_NS, 'rect');
				rect.setAttribute('x', String(xLeft));
				rect.setAttribute('y', String(y));
				rect.setAttribute('width', String(Math.max(0, xRight - xLeft)));
				rect.setAttribute('height', String(height));
				rect.setAttribute('fill', fillVar);
				zoneGroup.appendChild(rect);

				if (labelText) {
					const label = document.createElementNS(SVG_NS, 'text');
					label.setAttribute('x', String(labelX));
					label.setAttribute('y', String(labelY));
					label.setAttribute('text-anchor', anchor);
					label.setAttribute('class', 'tree-zone-label');
					label.textContent = labelText;
					zoneGroup.appendChild(label);
				}
			};

			const addVerticalDivider = (xPos: number) => {
				const line = document.createElementNS(SVG_NS, 'line');
				line.setAttribute('x1', String(xPos));
				line.setAttribute('x2', String(xPos));
				line.setAttribute('y1', String(y));
				line.setAttribute('y2', String(y + height));
				line.setAttribute('class', 'tree-zone-divider');
				zoneGroup.appendChild(line);
			};

			if (hasAncestors) {
				addVerticalZone(
					minX - padX,
					-ZONE_HALF_WIDTH,
					'var(--color-tree-zone-ancestors)',
					i18n.t('tree.zone.ancestors'),
					-ZONE_HALF_WIDTH - 16,
					'end'
				);
			}

			addVerticalZone(
				-ZONE_HALF_WIDTH,
				ZONE_HALF_WIDTH,
				'var(--color-tree-zone-current)',
				null,
				0,
				'start'
			);

			if (hasDescendants) {
				addVerticalZone(
					ZONE_HALF_WIDTH,
					maxX + padX,
					'var(--color-tree-zone-descendants)',
					i18n.t('tree.zone.descendants'),
					ZONE_HALF_WIDTH + 16,
					'start'
				);
			}

			if (hasAncestors) addVerticalDivider(-ZONE_HALF_WIDTH);
			if (hasDescendants) addVerticalDivider(ZONE_HALF_WIDTH);
			return;
		}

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
			labelText: string | null,
			labelY: number
		) => {
			const rect = document.createElementNS(SVG_NS, 'rect');
			rect.setAttribute('x', String(x));
			rect.setAttribute('y', String(yTop));
			rect.setAttribute('width', String(width));
			rect.setAttribute('height', String(Math.max(0, yBottom - yTop)));
			rect.setAttribute('fill', fillVar);
			zoneGroup.appendChild(rect);

			if (labelText) {
				const label = document.createElementNS(SVG_NS, 'text');
				label.setAttribute('x', String(labelX));
				label.setAttribute('y', String(labelY));
				label.setAttribute('class', 'tree-zone-label');
				label.textContent = labelText;
				zoneGroup.appendChild(label);
			}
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

		addZone(-ZONE_HALF_HEIGHT, ZONE_HALF_HEIGHT, 'var(--color-tree-zone-current)', null, 0);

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

	function clearPathHighlight(): void {
		if (!containerEl) return;
		containerEl.classList.remove('tree-path-active');
		if (cardHtmlInstance && chartInstance) {
			const mainDatum = chartInstance.store.getTreeMainDatum();
			if (mainDatum) {
				cardHtmlInstance.onLeavePathToMain(new Event('mouseleave'), mainDatum);
			}
		}
	}

	function applyPathHighlight(targetPersonId: string | null): void {
		if (!containerEl || !chartInstance || !cardHtmlInstance) return;
		clearPathHighlight();
		if (!targetPersonId || targetPersonId === tree.rootPersonId) return;

		const treeData = chartInstance.store.getTree()?.data ?? [];
		const match =
			treeData.find((item) => item.data.id === targetPersonId && !item.duplicate) ??
			treeData.find((item) => item.data.id === targetPersonId);
		if (!match) return;

		containerEl.classList.add('tree-path-active');
		cardHtmlInstance.onEnterPathToMain(new Event('mouseenter'), match);
	}

	function syncSelectedCardClass(): void {
		if (!containerEl) return;
		const cards = containerEl.querySelectorAll<HTMLElement>('.tree-card');
		cards.forEach((card) => {
			card.classList.toggle(
				'tree-card-selected',
				Boolean(selectedPersonId && card.dataset.personId === selectedPersonId)
			);
		});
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

	export function panToPerson(personId: string): void {
		if (!chartInstance || !chartHandlers?.cardToMiddle) return;
		const treeData = chartInstance.store.getTree()?.data ?? [];
		const match =
			treeData.find((item) => item.data.id === personId && !item.duplicate) ??
			treeData.find((item) => item.data.id === personId);
		if (!match) return;

		chartHandlers.cardToMiddle({
			datum: match,
			svg: chartInstance.svg,
			svg_dim: chartInstance.svg.getBoundingClientRect(),
			scale: 1,
			transition_time: getTransitionMs()
		});
	}

	export function exportPdfSnapshot(): ChartPdfSnapshot | null {
		if (!chartInstance || !containerEl) return null;
		const treeData = (chartInstance.store.getTree()?.data ?? []) as Array<
			CardTreeDatum & CardPosDatum
		>;
		if (treeData.length === 0) return null;

		const cards: ChartPdfCard[] = [];
		for (const d of treeData) {
			if (typeof d.x !== 'number' || typeof d.y !== 'number') continue;
			const info = d.data.data ?? {};
			const isEmpty = Boolean(d.data.to_add) || !info.fullName;
			const personId = d.data.id;
			const isCollapsed = !isEmpty && collapsedBranchIds.has(personId);
			cards.push({
				id: personId,
				x: d.x,
				y: d.y,
				width: 240,
				height: 96,
				fullName: isEmpty ? '?' : String(info.fullName),
				sex: isEmpty ? null : ((info.rawSex as 'M' | 'F' | null | undefined) ?? null),
				generationOffset: Number(info.generationOffset ?? 0),
				isDeceased: !isEmpty && Boolean(info.isDeceased),
				isRoot: !isEmpty && Boolean(d.data.main),
				isFocused: !isEmpty && Boolean(focusPersonId && personId === focusPersonId),
				isEmpty,
				isDuplicate: !isEmpty && Boolean(d.duplicate),
				collapsedDescendantCount: isCollapsed ? (descendantCountById.get(personId) ?? 0) : 0
			});
		}

		const links: ChartPdfLink[] = [];
		const linkEls = containerEl.querySelectorAll<SVGPathElement>('.links_view path.link');
		linkEls.forEach((pathEl) => {
			const pathD = pathEl.getAttribute('d');
			if (!pathD) return;
			links.push({
				pathD,
				isExSpouse: pathEl.classList.contains('tree-link-ex-spouse')
			});
		});

		return { cards, links };
	}

	function handleJump(personId: string): void {
		if (onjump) {
			onjump(personId);
		} else {
			onselect(personId);
			panToPerson(personId);
		}
	}

	$effect(() => {
		// Re-render imperative SVG zone labels whenever the active language or focus mode changes.
		void i18n.locale;
		void focusPersonId;
		void orientation;
		if (!loading && containerEl) {
			renderZoneBands(containerEl);
		}
	});

	$effect(() => {
		const nextOrientation = orientation;
		if (loading || !chartInstance || nextOrientation === appliedOrientation) return;
		appliedOrientation = nextOrientation;
		applyOrientationToChart(chartInstance, nextOrientation);
		chartInstance.updateTree({
			tree_position: 'main_to_middle',
			transition_time: getTransitionMs()
		});
	});

	$effect(() => {
		const nextCollapsedKey = collapsedKey;
		if (loading || !chartInstance || nextCollapsedKey === appliedCollapsedKey) return;
		appliedCollapsedKey = nextCollapsedKey;
		chartInstance.updateTree({
			tree_position: 'inherit',
			transition_time: getTransitionMs()
		});
	});

	$effect(() => {
		const currentSelected = selectedPersonId;
		if (loading || !containerEl) return;
		syncSelectedCardClass();
		applyPathHighlight(currentSelected);
	});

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
					.setSingleParentEmptyCard(true, { label: '?' })
					.setShowSiblingsOfMain(true)
					.setSortChildrenFunction(compareFamilyChartChildren)
					.setDuplicateBranchToggle(true)
					.setAncestryDepth(tree.upDepth)
					.setProgenyDepth(tree.downDepth)
					.setModifyTreeHierarchy((root, isAncestry) => {
						pruneCollapsedHierarchy(
							root as unknown as PrunableHierarchyNode,
							isAncestry,
							collapsedBranchIds
						);
					});

				appliedOrientation = orientation;
				appliedCollapsedKey = collapsedKey;
				applyOrientationToChart(chart, orientation);

				chart.setBeforeUpdate(() => {
					rebalanceMultiSpousePositions(chart.store.getTree());
				});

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
					syncSelectedCardClass();
					applyPathHighlight(selectedPersonId);
				});

				const cardHtml = chart.setCardHtml();
				cardHtmlInstance = cardHtml;
				cardHtml
					.setCardDim({ w: 240, h: 96 })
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
						const isSelected =
							!isPlaceholder && Boolean(selectedPersonId && d.data.id === selectedPersonId);
						const isDuplicate = !isPlaceholder && Boolean(d.duplicate);

						// Check if this card is rendered as an EX_SPOUSE partner
						let isExSpouse = false;
						const spouseId = d.spouse?.data?.id;
						if (!isPlaceholder && spouseId && d.data.id) {
							const edge = adapted.partnershipMap.get(partnershipKey(d.data.id, spouseId));
							isExSpouse = edge?.status === 'EX_SPOUSE';
						}

						const root = document.createElement('div');
						root.dataset.personId = d.data.id;
						root.className = [
							'tree-card',
							rawSex === 'M'
								? 'tree-card-male'
								: rawSex === 'F'
									? 'tree-card-female'
									: 'tree-card-unknown',
							isMain ? 'tree-card-main' : '',
							isFocused ? 'tree-card-focused' : '',
							isSelected ? 'tree-card-selected' : ''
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

						// Progressive-disclosure branch toggle: only on non-root descendant parents
						const canToggleBranch =
							!isPlaceholder &&
							!d.is_ancestry &&
							!d.spouse &&
							!isDuplicate &&
							Boolean(ontogglebranch) &&
							collapsibleBranchIds.has(d.data.id);

						if (canToggleBranch && ontogglebranch) {
							const isCollapsed = collapsedBranchIds.has(d.data.id);
							const count = descendantCountById.get(d.data.id) ?? 0;

							const toggleBtn = document.createElement('button');
							toggleBtn.type = 'button';
							toggleBtn.className = [
								'tree-branch-toggle',
								orientation === 'horizontal'
									? 'tree-branch-toggle-horizontal'
									: 'tree-branch-toggle-vertical',
								isCollapsed ? 'tree-branch-toggle-collapsed' : 'tree-branch-toggle-expanded'
							].join(' ');
							toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
							const actionLabel = isCollapsed
								? `${i18n.t('tree.branch.expand')}: ${fullName} (${count} ${i18n.t('tree.branch.descendantsHidden')})`
								: `${i18n.t('tree.branch.collapse')}: ${fullName}`;
							toggleBtn.setAttribute('aria-label', actionLabel);
							toggleBtn.setAttribute('title', actionLabel);
							toggleBtn.textContent = isCollapsed ? `+${count}` : '−';
							toggleBtn.addEventListener('click', (evt: MouseEvent) => {
								evt.stopPropagation();
								ontogglebranch(d.data.id);
							});
							toggleBtn.addEventListener('keydown', (evt: KeyboardEvent) => {
								if (evt.key === 'Enter' || evt.key === ' ') {
									evt.stopPropagation();
								}
							});
							cardEl.appendChild(toggleBtn);
						}
					});

				// Hover path-to-main highlight that restores selected person highlight on leave
				cardHtml.onCardMouseenter = (_e: Event, d: TreeDatum) => {
					if (d?.data?.to_add || !d?.data?.id) return;
					applyPathHighlight(d.data.id);
				};
				cardHtml.onCardMouseleave = () => {
					applyPathHighlight(selectedPersonId);
				};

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
		cardHtmlInstance = null;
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
						{#if ontoggleorientation}
							<Button
								variant="secondary"
								title={orientation === 'vertical'
									? i18n.t('tree.controls.orientationHorizontal')
									: i18n.t('tree.controls.orientationVertical')}
								onclick={ontoggleorientation}
								class="min-h-12 min-w-12 justify-start"
							>
								<i
									class="bi {orientation === 'vertical'
										? 'bi-diagram-2'
										: 'bi-diagram-3'} text-xl leading-none"
									aria-hidden="true"
								></i>
								<span class="sr-only sm:not-sr-only">
									{orientation === 'vertical'
										? i18n.t('tree.controls.orientationHorizontal')
										: i18n.t('tree.controls.orientationVertical')}
								</span>
							</Button>
						{/if}
						{#if hasCollapsibleBranches && ontoggleaccordion}
							<Button
								variant={accordionMode ? 'primary' : 'secondary'}
								aria-pressed={accordionMode}
								title={i18n.t('tree.controls.accordionMode')}
								onclick={ontoggleaccordion}
								class="min-h-12 min-w-12 justify-start"
							>
								<i class="bi bi-funnel text-xl leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only">{i18n.t('tree.controls.accordionMode')}</span>
							</Button>
						{/if}
						{#if hasCollapsibleBranches && (oncollapseall || onexpandall)}
							<Button
								variant={hasCollapsedBranches ? 'outline-primary' : 'secondary'}
								title={hasCollapsedBranches
									? i18n.t('tree.controls.expandBranches')
									: i18n.t('tree.controls.collapseBranches')}
								onclick={() => {
									if (hasCollapsedBranches) {
										onexpandall?.();
									} else {
										oncollapseall?.();
									}
								}}
								class="min-h-12 min-w-12 justify-start"
							>
								<i
									class="bi {hasCollapsedBranches
										? 'bi-arrows-angle-expand'
										: 'bi-arrows-angle-contract'} text-xl leading-none"
									aria-hidden="true"
								></i>
								<span class="sr-only sm:not-sr-only">
									{hasCollapsedBranches
										? i18n.t('tree.controls.expandBranches')
										: i18n.t('tree.controls.collapseBranches')}
								</span>
							</Button>
						{/if}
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
		transition: opacity 150ms ease;
	}

	.tree-chart-canvas :global(svg path.link.tree-link-ex-spouse) {
		stroke: var(--color-brand-error-border) !important;
		stroke-dasharray: 8 5 !important;
		stroke-width: 2.5px !important;
	}

	/* Path-to-main highlighting: emphasize active lineage path and gently dim surrounding branches */
	.tree-chart-canvas.tree-path-active :global(svg path.link:not(.f3-path-to-main)) {
		opacity: 0.35;
	}

	.tree-chart-canvas.tree-path-active :global(.card-inner:not(.f3-path-to-main)) {
		opacity: 0.45;
	}

	.tree-chart-canvas :global(svg path.link.f3-path-to-main) {
		stroke: var(--color-brand-primary) !important;
		stroke-width: 4px !important;
		opacity: 1 !important;
	}

	.tree-chart-canvas :global(.card-inner.f3-path-to-main) {
		opacity: 1 !important;
	}

	.tree-chart-canvas :global(.card-inner.f3-path-to-main .tree-card) {
		box-shadow:
			0 0 0 3px var(--color-brand-primary),
			0 4px 12px rgba(15, 23, 42, 0.18);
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
		position: relative;
		background: transparent !important;
		box-shadow: none !important;
		border: none !important;
		transition: opacity 150ms ease;
	}

	.tree-chart-canvas :global(.tree-card) {
		width: 240px;
		min-height: 92px;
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
		gap: 8px;
		padding: 8px 10px;
	}

	.tree-chart-canvas :global(.tree-card-avatar) {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
		background: #e2e8f0;
		color: var(--color-brand-muted);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 18px;
		border-radius: 50%;
	}

	.tree-chart-canvas :global(.tree-card-name) {
		font-size: 16px;
		font-weight: 700;
		line-height: 1.25;
		color: var(--color-brand-ink);
		overflow-wrap: break-word;
		word-break: break-word;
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

	/* Progressive-disclosure branch collapse/expand pill on card connector edge */
	.tree-chart-canvas :global(.tree-branch-toggle) {
		position: absolute;
		z-index: 5;
		min-width: 28px;
		height: 26px;
		padding: 0 7px;
		border-radius: 9999px;
		border: 2px solid var(--color-brand-border);
		background: var(--color-brand-card);
		color: var(--color-brand-ink);
		font-size: 13px;
		font-weight: 800;
		line-height: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.16);
		transition:
			opacity 150ms ease,
			transform 150ms ease;
	}

	/* Generous 44x44px invisible touch hit area without bloating the visual badge */
	.tree-chart-canvas :global(.tree-branch-toggle::after) {
		content: '';
		position: absolute;
		inset: -10px;
	}

	.tree-chart-canvas :global(.tree-branch-toggle-vertical) {
		left: 50%;
		bottom: -14px;
		transform: translateX(-50%);
	}

	.tree-chart-canvas :global(.tree-branch-toggle-horizontal) {
		top: 50%;
		right: -16px;
		transform: translateY(-50%);
	}

	/* Expanded state stays hidden at rest so cards remain clutter-free */
	.tree-chart-canvas :global(.tree-branch-toggle-expanded) {
		opacity: 0;
		pointer-events: none;
	}

	.tree-chart-canvas :global(.card-inner:hover .tree-branch-toggle-expanded),
	.tree-chart-canvas :global(.card-inner:focus-within .tree-branch-toggle-expanded),
	.tree-chart-canvas :global(.tree-card-selected ~ .tree-branch-toggle-expanded) {
		opacity: 1;
		pointer-events: auto;
	}

	/* Collapsed state always shows a crisp +N badge */
	.tree-chart-canvas :global(.tree-branch-toggle-collapsed) {
		opacity: 1;
		pointer-events: auto;
		background: var(--color-brand-primary);
		border-color: var(--color-brand-primary);
		color: #ffffff;
	}

	.tree-chart-canvas :global(.tree-branch-toggle:focus-visible) {
		outline: 4px solid var(--color-brand-primary);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		.tree-chart-canvas :global(svg path.link),
		.tree-chart-canvas :global(.card-inner),
		.tree-chart-canvas :global(.tree-branch-toggle) {
			transition: none;
		}
	}
</style>
