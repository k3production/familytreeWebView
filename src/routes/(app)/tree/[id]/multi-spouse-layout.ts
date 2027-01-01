export interface MultiSpouseNode {
	data: {
		id: string;
		rels?: {
			parents?: string[];
		};
	};
	x: number;
	y: number;
	sx?: number;
	sy?: number;
	psx?: number;
	psy?: number;
	is_ancestry?: boolean;
	spouses?: MultiSpouseNode[];
	children?: MultiSpouseNode[];
}

export interface RebalanceableTree {
	data: MultiSpouseNode[];
	is_horizontal?: boolean;
}

/**
 * Returns the center slot index for a person with `spouseCount` spouses.
 * Places spouses symmetrically on both sides:
 * - 2 spouses: Wife1 (0) - Husband (1) - Wife2 (2)
 * - 3 spouses: Wife3 (0) - Wife1 (1) - Husband (2) - Wife2 (3)
 * - 4 spouses: Wife3 (0) - Wife1 (1) - Husband (2) - Wife2 (3) - Wife4 (4)
 */
export function getCenterSpouseSlot(spouseCount: number): number {
	return Math.ceil(spouseCount / 2);
}

/**
 * Returns the placed slot index (0..spouseCount) for the `spouseIndex`-th spouse
 * around the centered partner.
 */
export function getSpouseSlotIndex(spouseIndex: number, spouseCount: number): number {
	const centerSlot = getCenterSpouseSlot(spouseCount);
	const offset = Math.floor(spouseIndex / 2) + 1;
	return spouseIndex % 2 === 0 ? centerSlot - offset : centerSlot + offset;
}

/**
 * Rebalances every non-ancestry person with 2+ spouses so the shared person sits in the middle
 * (`Wife1 - Husband - Wife2` or `Husband1 - Wife - Husband2`), reusing the exact slots already
 * reserved by `family-chart`'s `d3.tree()` layout so no cards collide with neighboring branches.
 * Also updates each spouse's child drop-point (`sx`) and each child's parent anchor (`psx`/`psy`).
 */
export function rebalanceMultiSpousePositions(tree: RebalanceableTree | null | undefined): void {
	if (!tree || !Array.isArray(tree.data)) return;

	const isHorizontal = Boolean(tree.is_horizontal);

	for (const node of tree.data) {
		if (node.is_ancestry || !node.spouses || node.spouses.length < 2) continue;

		const spouses = node.spouses;
		const k = spouses.length;
		const allMembers: MultiSpouseNode[] = [node, ...spouses];

		// Collect the exact sibling-axis slots already allocated by family-chart
		const slots = allMembers
			.map((member) => (isHorizontal ? member.y : member.x))
			.sort((a, b) => a - b);

		const centerSlot = getCenterSpouseSlot(k);
		const centerPos = slots[centerSlot];

		if (isHorizontal) {
			node.y = centerPos;
		} else {
			node.x = centerPos;
		}
		// Keep node's own single-parent drop anchor aligned with its new center position
		node.sx = centerPos;

		for (let i = 0; i < k; i++) {
			const sp = spouses[i];
			const slotIdx = getSpouseSlotIndex(i, k);
			const spPos = slots[slotIdx];

			if (isHorizontal) {
				sp.y = spPos;
			} else {
				sp.x = spPos;
			}

			// Immediate left (i=0) and right (i=1) spouses drop children from the midpoint
			// between the couple; outer spouses (i>=2) drop directly from their own card.
			const anchor = i < 2 ? (centerPos + spPos) / 2 : spPos;
			sp.sx = anchor;
			sp.sy = isHorizontal ? sp.x : sp.y;
		}

		// Sync children's parent anchor positions (psx/psy) with their actual other parent's anchor
		if (Array.isArray(node.children)) {
			for (const child of node.children) {
				const childParents = child.data.rels?.parents ?? [];
				const otherParent = spouses.find((sp) => childParents.includes(sp.data.id)) ?? node;
				const anchor = otherParent.sx ?? centerPos;
				if (isHorizontal) {
					child.psx = node.x;
					child.psy = anchor;
				} else {
					child.psx = anchor;
					child.psy = node.y;
				}
			}
		}
	}
}
