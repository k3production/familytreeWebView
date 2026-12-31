import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';

export interface DescendantBranchInfo {
	/** Total unique descendants reachable downward from each descendant-side person ID. */
	descendantCountById: Map<string, number>;
	/** All non-root descendant person IDs that have at least one child in the loaded tree. */
	collapsibleIds: Set<string>;
	/**
	 * For any person in the descendant subgraph (including spouses attached to descendants),
	 * the set of non-root descendant ancestor IDs that must be expanded to reveal that person.
	 */
	ancestorsToExpandById: Map<string, Set<string>>;
}

export interface PrunableHierarchyNode {
	data: { id: string };
	children?: PrunableHierarchyNode[];
}

/**
 * Computes descendant counts, collapsible branch IDs, and ancestor expansion chains
 * for the descendant subgraph rooted at `tree.rootPersonId`.
 */
export function computeDescendantBranchInfo(tree: ProjectedFamilyTree): DescendantBranchInfo {
	const nodeIds = new Set(tree.nodes.map((n) => n.id));
	const childrenByParent = new Map<string, string[]>();
	const parentsByChild = new Map<string, string[]>();
	const spousesByPerson = new Map<string, string[]>();

	for (const edge of tree.parentChildEdges) {
		if (!nodeIds.has(edge.parentId) || !nodeIds.has(edge.childId)) continue;
		const children = childrenByParent.get(edge.parentId) ?? [];
		if (!children.includes(edge.childId)) children.push(edge.childId);
		childrenByParent.set(edge.parentId, children);

		const parents = parentsByChild.get(edge.childId) ?? [];
		if (!parents.includes(edge.parentId)) parents.push(edge.parentId);
		parentsByChild.set(edge.childId, parents);
	}

	for (const edge of tree.partnershipEdges) {
		if (!nodeIds.has(edge.personAId) || !nodeIds.has(edge.personBId)) continue;
		const aList = spousesByPerson.get(edge.personAId) ?? [];
		if (!aList.includes(edge.personBId)) aList.push(edge.personBId);
		spousesByPerson.set(edge.personAId, aList);

		const bList = spousesByPerson.get(edge.personBId) ?? [];
		if (!bList.includes(edge.personAId)) bList.push(edge.personAId);
		spousesByPerson.set(edge.personBId, bList);
	}

	// Collect all nodes reachable downward from rootPersonId
	const reachableFromRoot = new Set<string>();
	if (nodeIds.has(tree.rootPersonId)) {
		const queue: string[] = [tree.rootPersonId];
		reachableFromRoot.add(tree.rootPersonId);
		while (queue.length > 0) {
			const current = queue.shift()!;
			for (const childId of childrenByParent.get(current) ?? []) {
				if (!reachableFromRoot.has(childId)) {
					reachableFromRoot.add(childId);
					queue.push(childId);
				}
			}
		}
	}

	// Compute unique descendant counts for each reachable person
	const descendantCountById = new Map<string, number>();
	const collapsibleIds = new Set<string>();

	for (const personId of reachableFromRoot) {
		const visited = new Set<string>();
		const stack = [...(childrenByParent.get(personId) ?? [])];
		while (stack.length > 0) {
			const nextId = stack.pop()!;
			if (visited.has(nextId) || nextId === personId) continue;
			visited.add(nextId);
			for (const childId of childrenByParent.get(nextId) ?? []) {
				if (!visited.has(childId)) stack.push(childId);
			}
		}
		descendantCountById.set(personId, visited.size);
		if (personId !== tree.rootPersonId && visited.size > 0) {
			collapsibleIds.add(personId);
		}
	}

	// For each reachable descendant, collect all non-root ancestors in the descendant subgraph
	const ancestorsToExpandById = new Map<string, Set<string>>();
	for (const personId of reachableFromRoot) {
		const ancestors = new Set<string>();
		const stack = [...(parentsByChild.get(personId) ?? [])];
		while (stack.length > 0) {
			const parentId = stack.pop()!;
			if (!reachableFromRoot.has(parentId) || parentId === personId) continue;
			if (parentId !== tree.rootPersonId && !ancestors.has(parentId)) {
				ancestors.add(parentId);
			}
			for (const gpId of parentsByChild.get(parentId) ?? []) {
				if (reachableFromRoot.has(gpId) && !ancestors.has(gpId) && gpId !== tree.rootPersonId) {
					stack.push(gpId);
				}
			}
		}
		ancestorsToExpandById.set(personId, ancestors);
	}

	// Spouses of descendants are rendered alongside their descendant partner; expanding the
	// partner's ancestors reveals the spouse too.
	for (const personId of reachableFromRoot) {
		const partnerAncestors = ancestorsToExpandById.get(personId);
		if (!partnerAncestors) continue;
		for (const spouseId of spousesByPerson.get(personId) ?? []) {
			if (reachableFromRoot.has(spouseId)) continue;
			const existing = ancestorsToExpandById.get(spouseId) ?? new Set<string>();
			for (const ancId of partnerAncestors) {
				existing.add(ancId);
			}
			ancestorsToExpandById.set(spouseId, existing);
		}
	}

	return {
		descendantCountById,
		collapsibleIds,
		ancestorsToExpandById
	};
}

/**
 * Prunes collapsed descendant subtrees inside `family-chart`'s `setModifyTreeHierarchy` callback.
 * Only applies to the progeny pass (`isAncestry === false`); root itself is never pruned.
 */
export function pruneCollapsedHierarchy(
	root: PrunableHierarchyNode,
	isAncestry: boolean,
	collapsedIds: ReadonlySet<string>
): void {
	if (isAncestry || collapsedIds.size === 0) return;

	function walk(node: PrunableHierarchyNode, isRoot: boolean): void {
		if (!isRoot && collapsedIds.has(node.data.id)) {
			node.children = undefined;
			return;
		}
		if (!node.children) return;
		for (const child of node.children) {
			walk(child, false);
		}
	}

	walk(root, true);
}

/**
 * Filters loaded tree nodes client-side by `fullName` or `alias` (case-insensitive).
 * Ranks prefix matches ahead of substring matches, then by `birthOrder`.
 */
export function filterTreeNodes(
	nodes: readonly ProjectedTreeNode[],
	query: string,
	limit = 20
): ProjectedTreeNode[] {
	const needle = query.trim().toLocaleLowerCase();
	if (!needle) return [];

	const scored: Array<{ node: ProjectedTreeNode; rank: number }> = [];

	for (const node of nodes) {
		const nameLower = node.fullName.toLocaleLowerCase();
		const aliasLower = node.alias?.toLocaleLowerCase() ?? '';

		if (nameLower.startsWith(needle)) {
			scored.push({ node, rank: 0 });
		} else if (aliasLower && aliasLower.startsWith(needle)) {
			scored.push({ node, rank: 1 });
		} else if (nameLower.includes(needle)) {
			scored.push({ node, rank: 2 });
		} else if (aliasLower && aliasLower.includes(needle)) {
			scored.push({ node, rank: 3 });
		}
	}

	scored.sort((a, b) => {
		if (a.rank !== b.rank) return a.rank - b.rank;
		if (a.node.birthOrder !== b.node.birthOrder) return a.node.birthOrder - b.node.birthOrder;
		return a.node.fullName.localeCompare(b.node.fullName);
	});

	return scored.slice(0, limit).map((item) => item.node);
}

/**
 * Finds all collapsible sibling branch IDs that share at least one parent with `personId`.
 * Used by Accordion Mode ("Focus One Branch") to auto-collapse siblings when a branch opens.
 */
export function getSiblingCollapsibleIds(
	tree: ProjectedFamilyTree,
	branchInfo: DescendantBranchInfo,
	personId: string
): string[] {
	const parentIds = new Set<string>();
	for (const edge of tree.parentChildEdges) {
		if (edge.childId === personId) {
			parentIds.add(edge.parentId);
		}
	}
	if (parentIds.size === 0) return [];

	const siblings = new Set<string>();
	for (const edge of tree.parentChildEdges) {
		if (
			parentIds.has(edge.parentId) &&
			edge.childId !== personId &&
			branchInfo.collapsibleIds.has(edge.childId)
		) {
			siblings.add(edge.childId);
		}
	}

	return [...siblings];
}

/**
 * Computes the collapsed branch IDs for Accordion Mode ("Focus One Branch"):
 * collapses all collapsible descendant branches except the ancestor chain leading
 * to `keepExpandedPersonId` (if provided).
 */
export function computeAccordionCollapsedIds(
	branchInfo: DescendantBranchInfo,
	keepExpandedPersonId: string | null
): Set<string> {
	const collapsed = new Set<string>(branchInfo.collapsibleIds);
	if (!keepExpandedPersonId) return collapsed;

	const ancestors = branchInfo.ancestorsToExpandById.get(keepExpandedPersonId);
	if (ancestors) {
		for (const ancId of ancestors) {
			collapsed.delete(ancId);
		}
	}

	return collapsed;
}
