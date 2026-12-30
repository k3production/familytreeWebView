import type { Data, Datum } from 'family-chart';
import type {
	ProjectedFamilyTree,
	ProjectedTreeNode,
	ProjectedTreePartnershipEdge
} from '#lib/types/tree.js';
import { partnershipKey } from './tree-visuals.js';

export interface AdaptedFamilyChartData {
	data: Data;
	mainId: string;
	partnershipMap: Map<string, ProjectedTreePartnershipEdge>;
}

/**
 * Comparator for `family-chart`'s `setSortChildrenFunction` so siblings and children
 * are ordered left-to-right by server-computed `birthOrder` (oldest first, undated by ID last).
 */
export function compareFamilyChartChildren(a: Datum, b: Datum): number {
	const orderA =
		typeof a.data?.birthOrder === 'number' ? a.data.birthOrder : Number.MAX_SAFE_INTEGER;
	const orderB =
		typeof b.data?.birthOrder === 'number' ? b.data.birthOrder : Number.MAX_SAFE_INTEGER;
	if (orderA !== orderB) return orderA - orderB;
	return a.id.localeCompare(b.id);
}

/**
 * Pure adapter from client-safe ProjectedFamilyTree to `family-chart` Datum[].
 * - Sorts spouses: current SPOUSE first, then startDate ascending.
 * - Sorts children: server-computed birthOrder ascending (oldest birth date first, undated by ID last).
 * - Preserves rawSex (including null) separately so unknown-sex cards render distinctly.
 */
export function adaptTreeToFamilyChart(tree: ProjectedFamilyTree): AdaptedFamilyChartData {
	const nodeById = new Map<string, ProjectedTreeNode>();
	for (const node of tree.nodes) {
		nodeById.set(node.id, node);
	}

	const parentsMap = new Map<string, string[]>();
	const childrenMap = new Map<string, string[]>();
	const spousesMap = new Map<
		string,
		Array<{ partnerId: string; edge: ProjectedTreePartnershipEdge }>
	>();
	const partnershipMap = new Map<string, ProjectedTreePartnershipEdge>();

	for (const edge of tree.parentChildEdges) {
		if (!nodeById.has(edge.parentId) || !nodeById.has(edge.childId)) continue;
		const ps = parentsMap.get(edge.childId) ?? [];
		if (!ps.includes(edge.parentId)) ps.push(edge.parentId);
		parentsMap.set(edge.childId, ps);

		const cs = childrenMap.get(edge.parentId) ?? [];
		if (!cs.includes(edge.childId)) cs.push(edge.childId);
		childrenMap.set(edge.parentId, cs);
	}

	for (const edge of tree.partnershipEdges) {
		if (!nodeById.has(edge.personAId) || !nodeById.has(edge.personBId)) continue;
		partnershipMap.set(partnershipKey(edge.personAId, edge.personBId), edge);

		const aList = spousesMap.get(edge.personAId) ?? [];
		if (!aList.some((item) => item.partnerId === edge.personBId)) {
			aList.push({ partnerId: edge.personBId, edge });
		}
		spousesMap.set(edge.personAId, aList);

		const bList = spousesMap.get(edge.personBId) ?? [];
		if (!bList.some((item) => item.partnerId === edge.personAId)) {
			bList.push({ partnerId: edge.personAId, edge });
		}
		spousesMap.set(edge.personBId, bList);
	}

	function sortSpouses(
		list: Array<{ partnerId: string; edge: ProjectedTreePartnershipEdge }>
	): string[] {
		return [...list]
			.sort((a, b) => {
				if (a.edge.status !== b.edge.status) {
					return a.edge.status === 'SPOUSE' ? -1 : 1;
				}
				const da = a.edge.startDate ?? '9999-99-99';
				const db = b.edge.startDate ?? '9999-99-99';
				return da.localeCompare(db);
			})
			.map((item) => item.partnerId);
	}

	function sortChildren(ids: string[]): string[] {
		return [...ids].sort((a, b) => {
			const orderA = nodeById.get(a)?.birthOrder ?? Number.MAX_SAFE_INTEGER;
			const orderB = nodeById.get(b)?.birthOrder ?? Number.MAX_SAFE_INTEGER;
			if (orderA !== orderB) return orderA - orderB;
			return a.localeCompare(b);
		});
	}

	const data: Data = tree.nodes.map((node): Datum => {
		const gender: 'M' | 'F' = node.sex === 'F' ? 'F' : 'M';
		return {
			id: node.id,
			data: {
				gender,
				rawSex: node.sex,
				fullName: node.fullName,
				generationOffset: node.generationOffset,
				isDeceased: node.isDeceased,
				birthOrder: node.birthOrder
			},
			rels: {
				parents: parentsMap.get(node.id) ?? [],
				spouses: sortSpouses(spousesMap.get(node.id) ?? []),
				children: sortChildren(childrenMap.get(node.id) ?? [])
			}
		};
	});

	return {
		data,
		mainId: tree.rootPersonId,
		partnershipMap
	};
}
