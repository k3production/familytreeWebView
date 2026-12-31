import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import {
	computeAccordionCollapsedIds,
	computeDescendantBranchInfo,
	filterTreeNodes,
	getSiblingCollapsibleIds,
	pruneCollapsedHierarchy,
	type PrunableHierarchyNode
} from '../tree-branches.js';

function makeNode(
	id: string,
	fullName: string,
	generationOffset: number,
	birthOrder: number,
	alias: string | null = null
): ProjectedTreeNode {
	return {
		id,
		fullName,
		alias,
		sex: 'M',
		birthYear: null,
		deathYear: null,
		isDeceased: false,
		generationOffset,
		birthOrder
	};
}

function makeSampleTree(): ProjectedFamilyTree {
	return {
		rootPersonId: 'root',
		upDepth: 5,
		downDepth: 5,
		maxDepth: 20,
		nodes: [
			makeNode('parent', 'Grandpa', -1, 0),
			makeNode('root', 'Budi Santoso', 0, 1, 'Pak Budi'),
			makeNode('childA', 'Adi Santoso', 1, 2),
			makeNode('childB', 'Citra Santoso', 1, 3),
			makeNode('grandA1', 'Deni Santoso', 2, 4),
			makeNode('grandA2', 'Eka Santoso', 2, 5),
			makeNode('grandA1Spouse', 'Fani Putri', 2, 6, 'Fani'),
			makeNode('greatA1', 'Gita Santoso', 3, 7)
		],
		parentChildEdges: [
			{ parentId: 'parent', childId: 'root' },
			{ parentId: 'root', childId: 'childA' },
			{ parentId: 'root', childId: 'childB' },
			{ parentId: 'childA', childId: 'grandA1' },
			{ parentId: 'childA', childId: 'grandA2' },
			{ parentId: 'grandA1', childId: 'greatA1' }
		],
		partnershipEdges: [
			{
				personAId: 'grandA1',
				personBId: 'grandA1Spouse',
				status: 'SPOUSE',
				startDate: '2020-01-01',
				endDate: null
			}
		]
	};
}

describe('computeDescendantBranchInfo', () => {
	it('computes descendant counts and marks only non-root descendant parents as collapsible', () => {
		const info = computeDescendantBranchInfo(makeSampleTree());

		expect(info.descendantCountById.get('root')).toBe(5);
		expect(info.descendantCountById.get('childA')).toBe(3);
		expect(info.descendantCountById.get('childB')).toBe(0);
		expect(info.descendantCountById.get('grandA1')).toBe(1);
		expect(info.descendantCountById.get('greatA1')).toBe(0);
		expect(info.descendantCountById.has('parent')).toBe(false);

		expect([...info.collapsibleIds].sort()).toEqual(['childA', 'grandA1']);
	});

	it('tracks ancestor chains for deep descendants and their spouses', () => {
		const info = computeDescendantBranchInfo(makeSampleTree());

		expect([...(info.ancestorsToExpandById.get('greatA1') ?? [])].sort()).toEqual([
			'childA',
			'grandA1'
		]);
		expect([...(info.ancestorsToExpandById.get('grandA1Spouse') ?? [])].sort()).toEqual(['childA']);
		expect([...(info.ancestorsToExpandById.get('childA') ?? [])]).toEqual([]);
	});
});

describe('pruneCollapsedHierarchy', () => {
	it('prunes children of collapsed non-root descendant nodes and skips ancestry pass', () => {
		const makeHierarchy = (): PrunableHierarchyNode => ({
			data: { id: 'root' },
			children: [
				{
					data: { id: 'childA' },
					children: [{ data: { id: 'grandA1' }, children: [{ data: { id: 'greatA1' } }] }]
				},
				{ data: { id: 'childB' } }
			]
		});

		const collapsed = new Set(['root', 'childA']);

		// Ancestry pass should never prune
		const ancestryTree = makeHierarchy();
		pruneCollapsedHierarchy(ancestryTree, true, collapsed);
		expect(ancestryTree.children?.[0].children).toHaveLength(1);

		// Progeny pass should prune childA but never root
		const progenyTree = makeHierarchy();
		pruneCollapsedHierarchy(progenyTree, false, collapsed);
		expect(progenyTree.children).toHaveLength(2);
		expect(progenyTree.children?.[0].children).toBeUndefined();
		expect(progenyTree.children?.[1].data.id).toBe('childB');
	});
});

describe('filterTreeNodes', () => {
	it('filters by fullName and alias case-insensitively and ranks prefix matches first', () => {
		const nodes = makeSampleTree().nodes;

		expect(filterTreeNodes(nodes, '   ')).toEqual([]);

		const byAlias = filterTreeNodes(nodes, 'pak budi');
		expect(byAlias.map((n) => n.id)).toEqual(['root']);

		const byName = filterTreeNodes(nodes, 'deni');
		expect(byName.map((n) => n.id)).toEqual(['grandA1']);

		const byPrefixRanking = filterTreeNodes(nodes, 'g');
		// Grandpa and Gita start with 'g'; both prefix matches ordered by birthOrder
		expect(byPrefixRanking.map((n) => n.id)).toEqual(['parent', 'greatA1']);
	});
});

describe('Accordion helpers', () => {
	it('finds collapsible sibling branches sharing a parent', () => {
		const tree = makeSampleTree();
		tree.nodes.push(makeNode('grandB1', 'Hana Santoso', 2, 8));
		tree.parentChildEdges.push({ parentId: 'childB', childId: 'grandB1' });

		const info = computeDescendantBranchInfo(tree);
		expect(getSiblingCollapsibleIds(tree, info, 'childA')).toEqual(['childB']);
		expect(getSiblingCollapsibleIds(tree, info, 'childB')).toEqual(['childA']);
		expect(getSiblingCollapsibleIds(tree, info, 'grandA1')).toEqual([]);
	});

	it('collapses all non-focused branches while keeping ancestor path to focused person open', () => {
		const tree = makeSampleTree();
		tree.nodes.push(makeNode('grandB1', 'Hana Santoso', 2, 8));
		tree.parentChildEdges.push({ parentId: 'childB', childId: 'grandB1' });

		const info = computeDescendantBranchInfo(tree);
		// Focus on greatA1 -> childA and grandA1 stay expanded, childB is collapsed
		const collapsed = computeAccordionCollapsedIds(info, 'greatA1');
		expect([...collapsed]).toEqual(['childB']);

		// Without a focus target, all collapsible branches start collapsed
		const collapsedNoFocus = computeAccordionCollapsedIds(info, null);
		expect([...collapsedNoFocus].sort()).toEqual(['childA', 'childB', 'grandA1']);
	});
});
