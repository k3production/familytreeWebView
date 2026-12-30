import type { PartnershipStatus } from '#lib/types/api.js';
import type { ProjectedFamilyTree } from '#lib/types/tree.js';

export type LineageRole = 'root' | 'lineage' | 'spouse' | 'other';

export interface LineageSpouseEntry {
	spouseId: string;
	status: PartnershipStatus;
	startDate: string | null;
}

export interface LineageInfo {
	/** Role of every node in the tree. */
	roleById: Map<string, LineageRole>;
	/** Spouses (people married into the lineage) grouped by the lineage person they are attached to. */
	spousesByLineageId: Map<string, LineageSpouseEntry[]>;
}

function walk(startId: string, adjacency: Map<string, string[]>, visited: Set<string>): void {
	const queue = [startId];
	while (queue.length > 0) {
		const current = queue.shift() as string;
		for (const next of adjacency.get(current) ?? []) {
			if (!visited.has(next)) {
				visited.add(next);
				queue.push(next);
			}
		}
	}
}

/**
 * Classifies tree nodes relative to the centered person:
 * - `root`: the centered person.
 * - `lineage`: direct ancestors and descendants (reachable via parent-child edges only).
 * - `spouse`: people not in the lineage who have a partnership with a lineage person.
 * - `other`: everyone else (e.g. a spouse's relatives); not shown in the list view.
 */
export function computeLineageInfo(tree: ProjectedFamilyTree): LineageInfo {
	const parentsOf = new Map<string, string[]>();
	const childrenOf = new Map<string, string[]>();

	for (const edge of tree.parentChildEdges) {
		const parents = parentsOf.get(edge.childId) ?? [];
		parents.push(edge.parentId);
		parentsOf.set(edge.childId, parents);

		const children = childrenOf.get(edge.parentId) ?? [];
		children.push(edge.childId);
		childrenOf.set(edge.parentId, children);
	}

	const lineageIds = new Set<string>([tree.rootPersonId]);
	walk(tree.rootPersonId, parentsOf, lineageIds);
	walk(tree.rootPersonId, childrenOf, lineageIds);

	const spousesByLineageId = new Map<string, LineageSpouseEntry[]>();
	const spouseIds = new Set<string>();

	const addSpouse = (lineageId: string, entry: LineageSpouseEntry): void => {
		const list = spousesByLineageId.get(lineageId) ?? [];
		if (!list.some((item) => item.spouseId === entry.spouseId)) {
			list.push(entry);
		}
		spousesByLineageId.set(lineageId, list);
		spouseIds.add(entry.spouseId);
	};

	for (const edge of tree.partnershipEdges) {
		const aInLineage = lineageIds.has(edge.personAId);
		const bInLineage = lineageIds.has(edge.personBId);
		if (aInLineage && !bInLineage) {
			addSpouse(edge.personAId, {
				spouseId: edge.personBId,
				status: edge.status,
				startDate: edge.startDate
			});
		} else if (bInLineage && !aInLineage) {
			addSpouse(edge.personBId, {
				spouseId: edge.personAId,
				status: edge.status,
				startDate: edge.startDate
			});
		}
	}

	for (const list of spousesByLineageId.values()) {
		list.sort((a, b) => {
			if (a.status !== b.status) return a.status === 'SPOUSE' ? -1 : 1;
			const da = a.startDate ?? '9999-99-99';
			const db = b.startDate ?? '9999-99-99';
			return da.localeCompare(db);
		});
	}

	const roleById = new Map<string, LineageRole>();
	for (const node of tree.nodes) {
		if (node.id === tree.rootPersonId) {
			roleById.set(node.id, 'root');
		} else if (lineageIds.has(node.id)) {
			roleById.set(node.id, 'lineage');
		} else if (spouseIds.has(node.id)) {
			roleById.set(node.id, 'spouse');
		} else {
			roleById.set(node.id, 'other');
		}
	}

	return { roleById, spousesByLineageId };
}
