import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';

export interface TopAncestorBranch {
	primaryId: string;
	label: string;
	generationOffset: number;
}

/**
 * Finds the top-most ancestor branch(es) at the lowest negative `generationOffset`.
 * Married top-level couples are collapsed into a single branch entry since both
 * partners share the same descendant tree.
 */
export function computeTopAncestorBranches(tree: ProjectedFamilyTree): TopAncestorBranch[] {
	if (tree.nodes.length === 0) return [];

	let minOffset = 0;
	for (const node of tree.nodes) {
		if (node.generationOffset < minOffset) {
			minOffset = node.generationOffset;
		}
	}

	if (minOffset >= 0) return [];

	const topNodes = tree.nodes.filter((n) => n.generationOffset === minOffset);
	const topById = new Map<string, ProjectedTreeNode>();
	for (const node of topNodes) {
		topById.set(node.id, node);
	}

	const partnersInTop = new Map<string, string[]>();
	for (const edge of tree.partnershipEdges) {
		if (!topById.has(edge.personAId) || !topById.has(edge.personBId)) continue;
		const aList = partnersInTop.get(edge.personAId) ?? [];
		if (!aList.includes(edge.personBId)) aList.push(edge.personBId);
		partnersInTop.set(edge.personAId, aList);

		const bList = partnersInTop.get(edge.personBId) ?? [];
		if (!bList.includes(edge.personAId)) bList.push(edge.personAId);
		partnersInTop.set(edge.personBId, bList);
	}

	const visited = new Set<string>();
	const branches: TopAncestorBranch[] = [];

	// Sort deterministically (prefer male first, then alphabetical)
	const sortedTop = [...topNodes].sort((a, b) => {
		if (a.sex !== b.sex) {
			if (a.sex === 'M') return -1;
			if (b.sex === 'M') return 1;
		}
		return a.fullName.localeCompare(b.fullName);
	});

	for (const node of sortedTop) {
		if (visited.has(node.id)) continue;
		visited.add(node.id);

		const partnerIds = (partnersInTop.get(node.id) ?? []).filter((pid) => !visited.has(pid));
		const partnerNames: string[] = [];
		for (const pid of partnerIds) {
			visited.add(pid);
			const p = topById.get(pid);
			if (p) partnerNames.push(p.fullName);
		}

		const label =
			partnerNames.length > 0 ? `${node.fullName} & ${partnerNames.join(', ')}` : node.fullName;

		branches.push({
			primaryId: node.id,
			label,
			generationOffset: minOffset
		});
	}

	return branches;
}

export function computeFullFamilyDownDepth(
	topOffset: number,
	currentDownDepth: number,
	maxDepth: number
): number {
	const needed = Math.abs(topOffset) + 2;
	return Math.min(maxDepth, Math.max(currentDownDepth, needed));
}
