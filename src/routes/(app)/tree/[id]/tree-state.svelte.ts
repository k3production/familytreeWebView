import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { PartnershipStatus } from '#lib/types/api.js';
import type {
	ProjectedFamilyTree,
	ProjectedTreeNode,
	ProjectedTreePartnershipEdge
} from '#lib/types/tree.js';
import {
	computeFullFamilyDownDepth,
	computeTopAncestorBranches,
	type TopAncestorBranch
} from './top-ancestors.js';
import {
	computeAccordionCollapsedIds,
	computeDescendantBranchInfo,
	getSiblingCollapsibleIds
} from './tree-branches.js';
import { computeLineageInfo, type LineageSpouseEntry } from './tree-lineage.js';
import { partnershipKey } from './tree-visuals.js';

export type TreeViewMode = 'chart' | 'fan' | 'list';
export type ChartOrientation = 'vertical' | 'horizontal';

export interface PartnerChildrenGroup {
	key: string;
	partner: ProjectedTreeNode | null;
	status: PartnershipStatus | null;
	startDate: string | null;
	endDate: string | null;
	children: ProjectedTreeNode[];
}

export interface LineageListEntry {
	person: ProjectedTreeNode;
	spouses: Array<{ person: ProjectedTreeNode; entry: LineageSpouseEntry }>;
}

export interface TreePageStateOptions {
	getTree: () => ProjectedFamilyTree;
	getFocusPersonId?: () => string | null;
	getFromProfile?: () => boolean;
	onNavigateTree: (
		personId: string,
		upDepth: number,
		downDepth: number,
		focusPersonId?: string | null,
		fromProfile?: boolean
	) => void;
	onOpenProfile: (personId: string) => void;
}

export class TreePageState {
	private readonly getTree: () => ProjectedFamilyTree;
	private readonly getFocusPersonId: () => string | null;
	private readonly getFromProfile: () => boolean;
	private readonly onNavigateTree: (
		personId: string,
		upDepth: number,
		downDepth: number,
		focusPersonId?: string | null,
		fromProfile?: boolean
	) => void;
	private readonly onOpenProfile: (personId: string) => void;

	viewMode = $state<TreeViewMode>('chart');
	chartOrientation = $state<ChartOrientation>('vertical');
	accordionMode = $state(false);
	collapsedBranchIds = new SvelteSet<string>();
	selectedPersonId = $state<string | null>(null);
	legendOpen = $state(false);
	chartFullscreen = $state(false);
	chartError = $state(false);

	constructor(options: TreePageStateOptions) {
		this.getTree = options.getTree;
		this.getFocusPersonId = options.getFocusPersonId ?? (() => null);
		this.getFromProfile = options.getFromProfile ?? (() => false);
		this.onNavigateTree = options.onNavigateTree;
		this.onOpenProfile = options.onOpenProfile;
	}

	get tree(): ProjectedFamilyTree {
		return this.getTree();
	}

	get focusPersonId(): string | null {
		return this.getFocusPersonId();
	}

	get fromProfile(): boolean {
		return this.getFromProfile();
	}

	profileTargetPersonId = $derived(this.focusPersonId ?? this.tree.rootPersonId);

	nodeById = $derived.by(() => {
		const map = new SvelteMap<string, ProjectedTreeNode>();
		for (const node of this.tree.nodes) {
			map.set(node.id, node);
		}
		return map;
	});

	rootNode = $derived(this.nodeById.get(this.tree.rootPersonId) ?? null);

	focusNode = $derived(this.focusPersonId ? (this.nodeById.get(this.focusPersonId) ?? null) : null);

	topAncestorBranches = $derived.by(() => computeTopAncestorBranches(this.tree));

	branchInfo = $derived.by(() => computeDescendantBranchInfo(this.tree));

	hasCollapsibleBranches = $derived(this.branchInfo.collapsibleIds.size > 0);

	hasCollapsedBranches = $derived(this.collapsedBranchIds.size > 0);

	selectedPerson = $derived(
		this.selectedPersonId ? (this.nodeById.get(this.selectedPersonId) ?? null) : null
	);

	parentsByChild = $derived.by(() => {
		const map = new SvelteMap<string, string[]>();
		for (const edge of this.tree.parentChildEdges) {
			const list = map.get(edge.childId) ?? [];
			if (!list.includes(edge.parentId)) list.push(edge.parentId);
			map.set(edge.childId, list);
		}
		return map;
	});

	childrenByParent = $derived.by(() => {
		const map = new SvelteMap<string, string[]>();
		for (const edge of this.tree.parentChildEdges) {
			const list = map.get(edge.parentId) ?? [];
			if (!list.includes(edge.childId)) list.push(edge.childId);
			map.set(edge.parentId, list);
		}
		return map;
	});

	partnershipMap = $derived.by(() => {
		const map = new SvelteMap<string, ProjectedTreePartnershipEdge>();
		for (const edge of this.tree.partnershipEdges) {
			map.set(partnershipKey(edge.personAId, edge.personBId), edge);
		}
		return map;
	});

	partnershipsByPerson = $derived.by(() => {
		const map = new SvelteMap<
			string,
			Array<{ partnerId: string; edge: ProjectedTreePartnershipEdge }>
		>();
		for (const edge of this.tree.partnershipEdges) {
			const aList = map.get(edge.personAId) ?? [];
			aList.push({ partnerId: edge.personBId, edge });
			map.set(edge.personAId, aList);

			const bList = map.get(edge.personBId) ?? [];
			bList.push({ partnerId: edge.personAId, edge });
			map.set(edge.personBId, bList);
		}
		for (const [id, list] of map.entries()) {
			list.sort((a, b) => {
				if (a.edge.status !== b.edge.status) {
					return a.edge.status === 'SPOUSE' ? -1 : 1;
				}
				const da = a.edge.startDate ?? '9999-99-99';
				const db = b.edge.startDate ?? '9999-99-99';
				return da.localeCompare(db);
			});
			map.set(id, list);
		}
		return map;
	});

	generationOffsets = $derived.by(() => {
		const offsets = new SvelteSet<number>();
		for (const node of this.tree.nodes) {
			offsets.add(node.generationOffset);
		}
		return [...offsets].sort((a, b) => a - b);
	});

	nodesByGeneration = $derived.by(() => {
		const map = new SvelteMap<number, ProjectedTreeNode[]>();
		for (const node of this.tree.nodes) {
			const list = map.get(node.generationOffset) ?? [];
			list.push(node);
			map.set(node.generationOffset, list);
		}
		for (const list of map.values()) {
			list.sort((a, b) => {
				if (a.birthOrder !== b.birthOrder) return a.birthOrder - b.birthOrder;
				return a.id.localeCompare(b.id);
			});
		}
		return map;
	});

	lineageInfo = $derived.by(() => computeLineageInfo(this.tree));

	/** Generation offsets that contain at least one direct-lineage person (for the list view). */
	lineageGenerationOffsets = $derived.by(() => {
		const offsets = new SvelteSet<number>();
		for (const node of this.tree.nodes) {
			const role = this.lineageInfo.roleById.get(node.id);
			if (role === 'root' || role === 'lineage') offsets.add(node.generationOffset);
		}
		return [...offsets].sort((a, b) => a - b);
	});

	/** Direct-lineage people per generation, each with spouses nested beneath them. */
	lineageEntriesByGeneration = $derived.by(() => {
		const map = new SvelteMap<number, LineageListEntry[]>();
		for (const node of this.tree.nodes) {
			const role = this.lineageInfo.roleById.get(node.id);
			if (role !== 'root' && role !== 'lineage') continue;
			const spouses = (this.lineageInfo.spousesByLineageId.get(node.id) ?? [])
				.map((entry) => ({ person: this.nodeById.get(entry.spouseId), entry }))
				.filter(
					(item): item is { person: ProjectedTreeNode; entry: LineageSpouseEntry } =>
						item.person !== undefined
				);
			const list = map.get(node.generationOffset) ?? [];
			list.push({ person: node, spouses });
			map.set(node.generationOffset, list);
		}
		for (const list of map.values()) {
			list.sort((a, b) => {
				if (a.person.birthOrder !== b.person.birthOrder) {
					return a.person.birthOrder - b.person.birthOrder;
				}
				return a.person.id.localeCompare(b.person.id);
			});
		}
		return map;
	});

	getParents(personId: string): ProjectedTreeNode[] {
		const ids = this.parentsByChild.get(personId) ?? [];
		return ids
			.map((id) => this.nodeById.get(id))
			.filter((n): n is ProjectedTreeNode => n !== undefined);
	}

	getPartnerGroups(personId: string): PartnerChildrenGroup[] {
		const partnerships = this.partnershipsByPerson.get(personId) ?? [];
		const allChildIds = this.childrenByParent.get(personId) ?? [];
		const assignedChildIds = new SvelteSet<string>();

		const sortChildren = (ids: string[]): ProjectedTreeNode[] =>
			ids
				.map((id) => this.nodeById.get(id))
				.filter((n): n is ProjectedTreeNode => n !== undefined)
				.sort((a, b) => {
					if (a.birthOrder !== b.birthOrder) return a.birthOrder - b.birthOrder;
					return a.id.localeCompare(b.id);
				});

		const groups: PartnerChildrenGroup[] = [];

		for (const { partnerId, edge } of partnerships) {
			const partner = this.nodeById.get(partnerId) ?? null;
			const sharedChildIds = allChildIds.filter((cid) =>
				(this.parentsByChild.get(cid) ?? []).includes(partnerId)
			);
			for (const cid of sharedChildIds) assignedChildIds.add(cid);

			groups.push({
				key: `partner:${partnerId}`,
				partner,
				status: edge.status,
				startDate: edge.startDate,
				endDate: edge.endDate,
				children: sortChildren(sharedChildIds)
			});
		}

		// Remaining children whose other parent is not in partnerships list
		const remainingChildIds = allChildIds.filter((cid) => !assignedChildIds.has(cid));
		if (remainingChildIds.length > 0) {
			groups.push({
				key: 'partner:unknown',
				partner: null,
				status: null,
				startDate: null,
				endDate: null,
				children: sortChildren(remainingChildIds)
			});
		}

		return groups;
	}

	selectPerson = (personId: string): void => {
		this.selectedPersonId = personId;
	};

	closePanel = (): void => {
		this.selectedPersonId = null;
	};

	toggleLegend = (): void => {
		this.legendOpen = !this.legendOpen;
	};

	setViewMode = (mode: TreeViewMode): void => {
		this.viewMode = mode;
		if (mode === 'list') {
			this.chartFullscreen = false;
		}
	};

	applyFullFamilyViewportDefault = (isLargeViewport: boolean): void => {
		if (!this.focusPersonId) return;
		if (isLargeViewport) {
			this.viewMode = 'fan';
			this.accordionMode = false;
			return;
		}
		this.viewMode = 'chart';
		this.accordionMode = true;
		this.collapsedBranchIds.clear();
		for (const id of computeAccordionCollapsedIds(this.branchInfo, this.focusPersonId)) {
			this.collapsedBranchIds.add(id);
		}
	};

	toggleAccordionMode = (): void => {
		const next = !this.accordionMode;
		this.accordionMode = next;
		if (next) {
			const keepTarget = this.selectedPersonId ?? this.focusPersonId;
			this.collapsedBranchIds.clear();
			for (const id of computeAccordionCollapsedIds(this.branchInfo, keepTarget)) {
				this.collapsedBranchIds.add(id);
			}
		}
	};

	setChartFullscreen = (fullscreen: boolean): void => {
		this.chartFullscreen = fullscreen;
	};

	toggleChartFullscreen = (): void => {
		this.chartFullscreen = !this.chartFullscreen;
	};

	toggleChartOrientation = (): void => {
		this.chartOrientation = this.chartOrientation === 'vertical' ? 'horizontal' : 'vertical';
	};

	isBranchCollapsible(personId: string): boolean {
		return this.branchInfo.collapsibleIds.has(personId);
	}

	isBranchCollapsed(personId: string): boolean {
		return this.collapsedBranchIds.has(personId);
	}

	getDescendantCount(personId: string): number {
		return this.branchInfo.descendantCountById.get(personId) ?? 0;
	}

	toggleBranchCollapse = (personId: string): void => {
		if (!this.branchInfo.collapsibleIds.has(personId)) return;
		if (this.collapsedBranchIds.has(personId)) {
			this.collapsedBranchIds.delete(personId);
			if (this.accordionMode) {
				for (const siblingId of getSiblingCollapsibleIds(this.tree, this.branchInfo, personId)) {
					this.collapsedBranchIds.add(siblingId);
				}
			}
		} else {
			this.collapsedBranchIds.add(personId);
		}
	};

	collapseAllBranches = (): void => {
		for (const id of this.branchInfo.collapsibleIds) {
			this.collapsedBranchIds.add(id);
		}
	};

	expandAllBranches = (): void => {
		this.accordionMode = false;
		this.collapsedBranchIds.clear();
	};

	expandToPerson = (personId: string): boolean => {
		if (this.accordionMode) {
			const nextCollapsed = computeAccordionCollapsedIds(this.branchInfo, personId);
			let changed = nextCollapsed.size !== this.collapsedBranchIds.size;
			if (!changed) {
				for (const id of nextCollapsed) {
					if (!this.collapsedBranchIds.has(id)) {
						changed = true;
						break;
					}
				}
			}
			if (changed) {
				this.collapsedBranchIds.clear();
				for (const id of nextCollapsed) {
					this.collapsedBranchIds.add(id);
				}
			}
			return changed;
		}
		const ancestors = this.branchInfo.ancestorsToExpandById.get(personId);
		if (!ancestors || ancestors.size === 0) return false;
		let changed = false;
		for (const ancId of ancestors) {
			if (this.collapsedBranchIds.delete(ancId)) {
				changed = true;
			}
		}
		return changed;
	};

	centerOnPerson = (personId: string): void => {
		this.selectedPersonId = null;
		const preserveFromProfile = this.fromProfile && personId === this.focusPersonId;
		this.onNavigateTree(
			personId,
			this.tree.upDepth,
			this.tree.downDepth,
			null,
			preserveFromProfile
		);
	};

	openFullFamily = (branch: TopAncestorBranch): void => {
		this.selectedPersonId = null;
		const nextDown = computeFullFamilyDownDepth(
			branch.generationOffset,
			this.tree.downDepth,
			this.tree.maxDepth
		);
		const focusTarget = this.focusPersonId ?? this.tree.rootPersonId;
		this.onNavigateTree(
			branch.primaryId,
			this.tree.upDepth,
			nextDown,
			focusTarget,
			this.fromProfile
		);
	};

	changeDepth = (upDepth: number, downDepth: number): void => {
		this.onNavigateTree(
			this.tree.rootPersonId,
			upDepth,
			downDepth,
			this.focusPersonId,
			this.fromProfile
		);
	};

	openProfile = (personId: string): void => {
		this.onOpenProfile(personId);
	};
}
