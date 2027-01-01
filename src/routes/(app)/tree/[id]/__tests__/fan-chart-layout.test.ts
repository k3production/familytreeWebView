import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import { computeFanChartLayout, describeArcWedge, wrapFullName } from '../fan-chart-layout.js';

function makeNode(
	id: string,
	fullName: string,
	generationOffset: number,
	birthOrder: number
): ProjectedTreeNode {
	return {
		id,
		fullName,
		alias: null,
		sex: 'M',
		birthYear: null,
		deathYear: null,
		isDeceased: false,
		generationOffset,
		birthOrder
	};
}

describe('computeFanChartLayout', () => {
	it('distributes concentric rings weighted by descendant count and records ancestor paths', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				makeNode('root', 'Budi Santoso', 0, 0),
				makeNode('spouse', 'Rina Wijaya', 0, 1),
				makeNode('childA', 'Adi Santoso', 1, 2),
				makeNode('childB', 'Citra Santoso', 1, 3),
				makeNode('grandA1', 'Deni Santoso', 2, 4),
				makeNode('grandA2', 'Eka Santoso', 2, 5),
				makeNode('grandA3', 'Fani Santoso', 2, 6)
			],
			parentChildEdges: [
				{ parentId: 'root', childId: 'childA' },
				{ parentId: 'root', childId: 'childB' },
				{ parentId: 'childA', childId: 'grandA1' },
				{ parentId: 'childA', childId: 'grandA2' },
				{ parentId: 'childA', childId: 'grandA3' }
			],
			partnershipEdges: [
				{
					personAId: 'root',
					personBId: 'spouse',
					status: 'SPOUSE',
					startDate: '1980-01-01',
					endDate: null
				}
			]
		};

		const layout = computeFanChartLayout(tree);
		expect(layout.centerNode?.person.id).toBe('root');
		expect(layout.centerNode?.spouses.map((s) => s.id)).toEqual(['spouse']);
		expect(layout.ringCount).toBe(2);
		expect(layout.wedges).toHaveLength(5);

		const childA = layout.wedges.find((w) => w.person.id === 'childA')!;
		const childB = layout.wedges.find((w) => w.person.id === 'childB')!;
		const grandA1 = layout.wedges.find((w) => w.person.id === 'grandA1')!;

		// childA has 3 leaves vs childB's 1 leaf -> 3/4 vs 1/4 of 2π
		expect(childA.endAngle - childA.startAngle).toBeCloseTo(Math.PI * 1.5, 4);
		expect(childB.endAngle - childB.startAngle).toBeCloseTo(Math.PI * 0.5, 4);
		expect(grandA1.ring).toBe(2);
		expect(grandA1.ancestorIds).toEqual(['root', 'childA']);
	});

	it('handles cousin-marriage duplicates without infinite recursion', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				makeNode('root', 'Root', 0, 0),
				makeNode('c1', 'Child 1', 1, 1),
				makeNode('c2', 'Child 2', 1, 2),
				makeNode('shared', 'Shared Grandchild', 2, 3),
				makeNode('leaf', 'Great Grandchild', 3, 4)
			],
			parentChildEdges: [
				{ parentId: 'root', childId: 'c1' },
				{ parentId: 'root', childId: 'c2' },
				{ parentId: 'c1', childId: 'shared' },
				{ parentId: 'c2', childId: 'shared' },
				{ parentId: 'shared', childId: 'leaf' }
			],
			partnershipEdges: []
		};

		const layout = computeFanChartLayout(tree);
		const sharedWedges = layout.wedges.filter((w) => w.person.id === 'shared');
		expect(sharedWedges).toHaveLength(2);
		expect(sharedWedges.filter((w) => w.isDuplicate)).toHaveLength(1);
		expect(layout.wedges.filter((w) => w.person.id === 'leaf')).toHaveLength(1);
	});

	it('renders valid SVG paths for both partial and full-circle wedges', () => {
		const partial = describeArcWedge(75, 166, 0, Math.PI / 2);
		expect(partial).toContain('A 166 166 0 0 1');
		expect(partial.endsWith('Z')).toBe(true);

		const fullCircle = describeArcWedge(75, 166, 0, Math.PI * 2);
		expect(fullCircle.match(/A 166 166/g)?.length).toBe(2);
		expect(fullCircle.endsWith('Z')).toBe(true);
	});

	it('preserves full names without ellipsis truncation and expands ring thickness dynamically', () => {
		const longName = 'Muhammad Abdullah Santoso Prawirodirjo';
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [makeNode('root', longName, 0, 0), makeNode('child1', longName, 1, 1)],
			parentChildEdges: [{ parentId: 'root', childId: 'child1' }],
			partnershipEdges: []
		};

		const layout = computeFanChartLayout(tree);
		expect(layout.centerNode?.nameLines.join(' ')).toBe(longName);
		expect(layout.centerNode?.nameLines.join(' ')).not.toContain('…');

		const wedge = layout.wedges[0];
		expect(wedge.labelLines.join(' ')).toBe(longName);
		expect(wedge.labelLines.join(' ')).not.toContain('…');
		const longestLine = Math.max(...wedge.labelLines.map((l) => l.length));
		expect(wedge.outerRadius - wedge.innerRadius).toBeGreaterThanOrEqual(
			Math.ceil(longestLine * (wedge.labelFontSize * 0.86) + 34)
		);
		expect(layout.centerNode!.radius).toBeGreaterThan(76);
		expect(wrapFullName(longName, 2, 16)).toHaveLength(2);
	});

	it('gives childless siblings a readable minimum angular floor alongside large branches', () => {
		const nodes = [
			makeNode('root', 'Root', 0, 0),
			makeNode('childless', 'Childless Sibling', 1, 1),
			makeNode('bigParent', 'Big Branch', 1, 2)
		];
		const edges = [
			{ parentId: 'root', childId: 'childless' },
			{ parentId: 'root', childId: 'bigParent' }
		];

		// Add 60 grandchildren under bigParent so raw leaf ratio would be 1/61 (~0.103 rad)
		for (let i = 0; i < 60; i++) {
			const id = `gc${i}`;
			nodes.push(makeNode(id, `Grandchild ${i}`, 2, 10 + i));
			edges.push({ parentId: 'bigParent', childId: id });
		}

		const layout = computeFanChartLayout({
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes,
			parentChildEdges: edges,
			partnershipEdges: []
		});

		const childlessWedge = layout.wedges.find((w) => w.person.id === 'childless')!;
		const innerArcPx =
			(childlessWedge.innerRadius + 14) * (childlessWedge.endAngle - childlessWedge.startAngle);
		// Must be boosted well above the raw 1/61 share to stay readable
		expect(innerArcPx).toBeGreaterThanOrEqual(25);
		expect(childlessWedge.labelFontSize).toBeGreaterThanOrEqual(11);
	});
});
