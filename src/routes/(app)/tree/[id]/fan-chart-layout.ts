import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';

export const FAN_CENTER_RADIUS = 76;
export const FAN_MIN_RING_THICKNESS = 110;
export const FAN_RING_GAP = 3;
const FAN_MIN_WEDGE_ARC_PX = 26;

export interface FanCenterNode {
	person: ProjectedTreeNode;
	spouses: ProjectedTreeNode[];
	radius: number;
	nameLines: string[];
	spouseLines: string[];
}

export interface FanWedge {
	key: string;
	person: ProjectedTreeNode;
	spouses: ProjectedTreeNode[];
	ring: number;
	startAngle: number;
	endAngle: number;
	midAngle: number;
	innerRadius: number;
	outerRadius: number;
	path: string;
	centerX: number;
	centerY: number;
	labelX: number;
	labelY: number;
	labelRotation: number;
	labelLines: string[];
	labelFontSize: number;
	isDuplicate: boolean;
	ancestorIds: string[];
}

export interface FanChartLayout {
	centerNode: FanCenterNode | null;
	wedges: FanWedge[];
	maxRadius: number;
	ringCount: number;
}

interface HierarchyItem {
	person: ProjectedTreeNode;
	ring: number;
	isDuplicate: boolean;
	ancestorIds: string[];
	children: HierarchyItem[];
	weight: number;
}

interface PendingWedge {
	key: string;
	person: ProjectedTreeNode;
	spouses: ProjectedTreeNode[];
	ring: number;
	startAngle: number;
	endAngle: number;
	midAngle: number;
	isDuplicate: boolean;
	ancestorIds: string[];
}

function polarToCartesian(radius: number, angleRad: number): [number, number] {
	const theta = angleRad - Math.PI / 2;
	return [radius * Math.cos(theta), radius * Math.sin(theta)];
}

function roundCoord(value: number): string {
	return (Math.round(value * 100) / 100).toString();
}

/**
 * Generates an SVG path string for an annular sector (wedge) between innerRadius and outerRadius.
 * Handles full-circle (2π) wedges cleanly using two 180-degree arcs.
 */
export function describeArcWedge(
	innerRadius: number,
	outerRadius: number,
	startAngle: number,
	endAngle: number
): string {
	const span = endAngle - startAngle;
	if (span >= Math.PI * 2 - 1e-4) {
		const [ox0, oy0] = polarToCartesian(outerRadius, 0);
		const [ox1, oy1] = polarToCartesian(outerRadius, Math.PI);
		const [ix0, iy0] = polarToCartesian(innerRadius, 0);
		const [ix1, iy1] = polarToCartesian(innerRadius, Math.PI);
		const R = roundCoord(outerRadius);
		const r = roundCoord(innerRadius);
		return [
			`M ${roundCoord(ox0)} ${roundCoord(oy0)}`,
			`A ${R} ${R} 0 1 1 ${roundCoord(ox1)} ${roundCoord(oy1)}`,
			`A ${R} ${R} 0 1 1 ${roundCoord(ox0)} ${roundCoord(oy0)}`,
			`M ${roundCoord(ix0)} ${roundCoord(iy0)}`,
			`A ${r} ${r} 0 1 0 ${roundCoord(ix1)} ${roundCoord(iy1)}`,
			`A ${r} ${r} 0 1 0 ${roundCoord(ix0)} ${roundCoord(iy0)}`,
			'Z'
		].join(' ');
	}

	const [oxStart, oyStart] = polarToCartesian(outerRadius, startAngle);
	const [oxEnd, oyEnd] = polarToCartesian(outerRadius, endAngle);
	const [ixEnd, iyEnd] = polarToCartesian(innerRadius, endAngle);
	const [ixStart, iyStart] = polarToCartesian(innerRadius, startAngle);
	const largeArc = span > Math.PI ? 1 : 0;
	const R = roundCoord(outerRadius);
	const r = roundCoord(innerRadius);

	return [
		`M ${roundCoord(oxStart)} ${roundCoord(oyStart)}`,
		`A ${R} ${R} 0 ${largeArc} 1 ${roundCoord(oxEnd)} ${roundCoord(oyEnd)}`,
		`L ${roundCoord(ixEnd)} ${roundCoord(iyEnd)}`,
		`A ${r} ${r} 0 ${largeArc} 0 ${roundCoord(ixStart)} ${roundCoord(iyStart)}`,
		'Z'
	].join(' ');
}

/**
 * Wraps a name across up to `maxLines` balanced lines on word boundaries without ever truncating.
 */
export function wrapFullName(text: string, maxLines: number, targetCharsPerLine: number): string[] {
	const cleaned = text.trim().replace(/\s+/g, ' ');
	if (!cleaned) return [];
	if (maxLines <= 1 || cleaned.length <= targetCharsPerLine) return [cleaned];

	const words = cleaned.split(' ');
	if (words.length <= 1) return [cleaned];

	if (maxLines === 2) {
		let bestSplit = 1;
		let bestMaxLen = Number.POSITIVE_INFINITY;
		for (let i = 1; i < words.length; i++) {
			const left = words.slice(0, i).join(' ');
			const right = words.slice(i).join(' ');
			const maxLen = Math.max(left.length, right.length);
			if (maxLen < bestMaxLen) {
				bestMaxLen = maxLen;
				bestSplit = i;
			}
		}
		return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
	}

	const lines: string[] = [];
	let current = '';
	for (const word of words) {
		if (!current) {
			current = word;
		} else if (
			current.length + 1 + word.length <= targetCharsPerLine ||
			lines.length === maxLines - 1
		) {
			current = `${current} ${word}`;
		} else {
			lines.push(current);
			current = word;
		}
	}
	if (current) lines.push(current);
	return lines;
}

/**
 * Computes a pure polar-coordinate concentric Fan / Radial Chart layout from `ProjectedFamilyTree`.
 * - Ring 0 (center): `tree.rootPersonId` (with full wrapped name + spouses).
 * - Rings 1..N: Descendants radiating 360° outward, weighted by leaf count.
 * - Dynamic per-ring radial thickness ensures every full name is visible without truncation.
 * - Cousin-marriage duplicates are rendered as leaf wedges (`isDuplicate: true`) to avoid cycles.
 */
export function computeFanChartLayout(tree: ProjectedFamilyTree): FanChartLayout {
	const nodeById = new Map<string, ProjectedTreeNode>();
	for (const node of tree.nodes) {
		nodeById.set(node.id, node);
	}

	const rootPerson = nodeById.get(tree.rootPersonId);
	if (!rootPerson) {
		return {
			centerNode: null,
			wedges: [],
			maxRadius: FAN_CENTER_RADIUS,
			ringCount: 0
		};
	}

	const childrenByParent = new Map<string, string[]>();
	for (const edge of tree.parentChildEdges) {
		if (!nodeById.has(edge.parentId) || !nodeById.has(edge.childId)) continue;
		const list = childrenByParent.get(edge.parentId) ?? [];
		if (!list.includes(edge.childId)) list.push(edge.childId);
		childrenByParent.set(edge.parentId, list);
	}

	for (const [parentId, ids] of childrenByParent.entries()) {
		ids.sort((a, b) => {
			const orderA = nodeById.get(a)?.birthOrder ?? Number.MAX_SAFE_INTEGER;
			const orderB = nodeById.get(b)?.birthOrder ?? Number.MAX_SAFE_INTEGER;
			if (orderA !== orderB) return orderA - orderB;
			return a.localeCompare(b);
		});
		childrenByParent.set(parentId, ids);
	}

	const spousesByPerson = new Map<string, ProjectedTreeNode[]>();
	for (const edge of tree.partnershipEdges) {
		const a = nodeById.get(edge.personAId);
		const b = nodeById.get(edge.personBId);
		if (!a || !b) continue;
		const aList = spousesByPerson.get(a.id) ?? [];
		if (!aList.some((p) => p.id === b.id)) aList.push(b);
		spousesByPerson.set(a.id, aList);

		const bList = spousesByPerson.get(b.id) ?? [];
		if (!bList.some((p) => p.id === a.id)) bList.push(a);
		spousesByPerson.set(b.id, bList);
	}

	const seenExpanded = new Set<string>([rootPerson.id]);

	function buildChildren(parentId: string, ring: number, ancestorIds: string[]): HierarchyItem[] {
		if (ring > tree.downDepth) return [];
		const childIds = childrenByParent.get(parentId) ?? [];
		const items: HierarchyItem[] = [];

		for (const childId of childIds) {
			const person = nodeById.get(childId);
			if (!person) continue;

			const isDuplicate = seenExpanded.has(childId);
			let children: HierarchyItem[] = [];
			if (!isDuplicate) {
				seenExpanded.add(childId);
				children = buildChildren(childId, ring + 1, [...ancestorIds, childId]);
			}

			const weight =
				children.length === 0 ? 1 : children.reduce((sum, child) => sum + child.weight, 0);

			items.push({
				person,
				ring,
				isDuplicate,
				ancestorIds,
				children,
				weight
			});
		}

		return items;
	}

	// Center circle: wrap root + spouse names cleanly using true circular chord clearance
	const centerSpouses = spousesByPerson.get(rootPerson.id) ?? [];
	const rootLabel = rootPerson.isDeceased ? `${rootPerson.fullName} †` : rootPerson.fullName;
	const centerNameLines = wrapFullName(rootLabel, 3, 16);
	const centerSpouseLines =
		centerSpouses.length > 0
			? wrapFullName(`& ${centerSpouses.map((s) => s.fullName).join(', ')}`, 2, 18)
			: [];
	const maxCenterNameChars = Math.max(...centerNameLines.map((l) => l.length), 0);
	const maxCenterSpouseChars = Math.max(...centerSpouseLines.map((l) => l.length), 0);
	const maxHalfWidth = Math.max(maxCenterNameChars * 5.2, maxCenterSpouseChars * 4.5, 42);
	const maxHalfHeight =
		(centerNameLines.length * 17 +
			centerSpouseLines.length * 15 +
			(centerSpouseLines.length > 0 ? 4 : 0)) /
		2;
	const centerRadius = Math.max(
		FAN_CENTER_RADIUS,
		Math.ceil(Math.hypot(maxHalfWidth, maxHalfHeight) + 20)
	);

	// First pass: assign angular spans per ring
	const rootChildren = buildChildren(rootPerson.id, 1, [rootPerson.id]);
	const pendingByRing = new Map<number, PendingWedge[]>();
	const keyCount = new Map<string, number>();
	let maxRing = 0;

	function distributeSpansWithFloor(
		weights: number[],
		totalSpan: number,
		desiredMinSpan: number
	): number[] {
		const count = weights.length;
		if (count === 0) return [];
		const effectiveMin = Math.min(desiredMinSpan, totalSpan / count);
		const spans = new Array<number>(count).fill(0);
		const pinned = new Array<boolean>(count).fill(false);

		let remainingSpan = totalSpan;
		let remainingWeight = weights.reduce((sum, w) => sum + w, 0);

		for (let iter = 0; iter < count; iter++) {
			let newlyPinned = false;
			for (let i = 0; i < count; i++) {
				if (pinned[i]) continue;
				const share = remainingWeight > 0 ? (weights[i] / remainingWeight) * remainingSpan : 0;
				if (share < effectiveMin) {
					pinned[i] = true;
					spans[i] = effectiveMin;
					remainingSpan -= effectiveMin;
					remainingWeight -= weights[i];
					newlyPinned = true;
				}
			}
			if (!newlyPinned) break;
		}

		for (let i = 0; i < count; i++) {
			if (!pinned[i]) {
				spans[i] = remainingWeight > 0 ? (weights[i] / remainingWeight) * remainingSpan : 0;
			}
		}

		return spans;
	}

	function collectPending(items: HierarchyItem[], rangeStart: number, rangeEnd: number): void {
		if (items.length === 0) return;

		const ring = items[0].ring;
		const approxInnerRadius =
			centerRadius + (ring - 1) * (FAN_MIN_RING_THICKNESS + FAN_RING_GAP) + FAN_RING_GAP;
		const desiredMinSpan = FAN_MIN_WEDGE_ARC_PX / Math.max(approxInnerRadius + 14, 1);
		const spans = distributeSpansWithFloor(
			items.map((item) => item.weight),
			rangeEnd - rangeStart,
			desiredMinSpan
		);

		let cursor = rangeStart;

		for (let idx = 0; idx < items.length; idx++) {
			const item = items[idx];
			const wedgeSpan = spans[idx];
			const startAngle = cursor;
			const endAngle = cursor + wedgeSpan;
			const midAngle = (startAngle + endAngle) / 2;
			cursor = endAngle;

			if (item.ring > maxRing) maxRing = item.ring;

			const seenCount = (keyCount.get(item.person.id) ?? 0) + 1;
			keyCount.set(item.person.id, seenCount);
			const key = seenCount === 1 ? item.person.id : `${item.person.id}#dup-${seenCount}`;

			const list = pendingByRing.get(item.ring) ?? [];
			list.push({
				key,
				person: item.person,
				spouses: spousesByPerson.get(item.person.id) ?? [],
				ring: item.ring,
				startAngle,
				endAngle,
				midAngle,
				isDuplicate: item.isDuplicate,
				ancestorIds: item.ancestorIds
			});
			pendingByRing.set(item.ring, list);

			if (item.children.length > 0) {
				collectPending(item.children, startAngle, endAngle);
			}
		}
	}

	collectPending(rootChildren, 0, Math.PI * 2);

	// Second pass: compute per-ring dynamic thickness using bold char width & inner-edge arc width
	const wedges: FanWedge[] = [];
	let currentOuterRadius = centerRadius;

	for (let ring = 1; ring <= maxRing; ring++) {
		const ringItems = pendingByRing.get(ring) ?? [];
		const innerRadius = currentOuterRadius + FAN_RING_GAP;

		const measured = ringItems.map((item) => {
			const wedgeSpan = item.endAngle - item.startAngle;
			const innerArcWidth = (innerRadius + 14) * wedgeSpan;
			const fullText = item.person.isDeceased ? `${item.person.fullName} †` : item.person.fullName;
			const allowTwoLines = innerArcWidth >= 28 && fullText.length > 14 && fullText.includes(' ');
			const labelLines = wrapFullName(fullText, allowTwoLines ? 2 : 1, 16);
			const longestLine = Math.max(...labelLines.map((l) => l.length), 1);

			const labelFontSize =
				labelLines.length >= 2
					? Math.min(13, Math.max(7, Math.floor((innerArcWidth - 4) / 2.5)))
					: Math.min(13, Math.max(6, Math.floor((innerArcWidth - 3) / 1.3)));

			const requiredRadial = Math.ceil(longestLine * (labelFontSize * 0.86) + 34);
			return { item, labelLines, labelFontSize, requiredRadial };
		});

		const ringThickness = Math.max(
			FAN_MIN_RING_THICKNESS,
			...measured.map((m) => m.requiredRadial)
		);
		const outerRadius = innerRadius + ringThickness;
		const midRadius = (innerRadius + outerRadius) / 2;
		currentOuterRadius = outerRadius;

		for (const { item, labelLines, labelFontSize } of measured) {
			const [centerX, centerY] = polarToCartesian(midRadius, item.midAngle);

			// Radial label oriented along the spoke, flipped on the left half so text is never upside down
			let labelRotation = (item.midAngle * 180) / Math.PI - 90;
			if (item.midAngle > Math.PI) {
				labelRotation += 180;
			}

			wedges.push({
				key: item.key,
				person: item.person,
				spouses: item.spouses,
				ring: item.ring,
				startAngle: item.startAngle,
				endAngle: item.endAngle,
				midAngle: item.midAngle,
				innerRadius,
				outerRadius,
				path: describeArcWedge(innerRadius, outerRadius, item.startAngle, item.endAngle),
				centerX,
				centerY,
				labelX: centerX,
				labelY: centerY,
				labelRotation: Math.round(labelRotation * 100) / 100,
				labelLines,
				labelFontSize,
				isDuplicate: item.isDuplicate,
				ancestorIds: item.ancestorIds
			});
		}
	}

	return {
		centerNode: {
			person: rootPerson,
			spouses: centerSpouses,
			radius: centerRadius,
			nameLines: centerNameLines,
			spouseLines: centerSpouseLines
		},
		wedges,
		maxRadius: currentOuterRadius,
		ringCount: maxRing
	};
}
