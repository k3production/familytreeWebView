import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import { computeLineageInfo } from '../tree-lineage.js';

function node(id: string, generationOffset: number): ProjectedTreeNode {
	return {
		id,
		fullName: id,
		alias: null,
		sex: null,
		birthYear: null,
		deathYear: null,
		isDeceased: false,
		generationOffset,
		birthOrder: 0
	};
}

describe('computeLineageInfo', () => {
	it('classifies lineage, nested spouses (current before ex) and hides spouse relatives', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				node('parent', -1),
				node('root', 0),
				node('rootWife', 0),
				node('child', 1),
				node('childExWife', 1),
				node('childWife', 1),
				node('wifeFather', 0),
				node('grandchild', 2)
			],
			parentChildEdges: [
				{ parentId: 'parent', childId: 'root' },
				{ parentId: 'root', childId: 'child' },
				{ parentId: 'child', childId: 'grandchild' },
				{ parentId: 'wifeFather', childId: 'rootWife' }
			],
			partnershipEdges: [
				{
					personAId: 'root',
					personBId: 'rootWife',
					status: 'SPOUSE',
					startDate: null,
					endDate: null
				},
				{
					personAId: 'childWife',
					personBId: 'child',
					status: 'SPOUSE',
					startDate: '2005-01-01',
					endDate: null
				},
				{
					personAId: 'child',
					personBId: 'childExWife',
					status: 'EX_SPOUSE',
					startDate: '1999-01-01',
					endDate: '2003-01-01'
				}
			]
		};

		const info = computeLineageInfo(tree);

		expect(info.roleById.get('root')).toBe('root');
		expect(info.roleById.get('parent')).toBe('lineage');
		expect(info.roleById.get('child')).toBe('lineage');
		expect(info.roleById.get('grandchild')).toBe('lineage');
		expect(info.roleById.get('rootWife')).toBe('spouse');
		expect(info.roleById.get('childWife')).toBe('spouse');
		expect(info.roleById.get('childExWife')).toBe('spouse');
		expect(info.roleById.get('wifeFather')).toBe('other');

		expect(info.spousesByLineageId.get('child')?.map((s) => s.spouseId)).toEqual([
			'childWife',
			'childExWife'
		]);
		expect(info.spousesByLineageId.get('root')?.map((s) => s.spouseId)).toEqual(['rootWife']);
	});

	it('keeps a cousin marriage partner in the lineage instead of treating them as a spouse', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [node('root', 0), node('a', 1), node('b', 1)],
			parentChildEdges: [
				{ parentId: 'root', childId: 'a' },
				{ parentId: 'root', childId: 'b' }
			],
			partnershipEdges: [
				{ personAId: 'a', personBId: 'b', status: 'SPOUSE', startDate: null, endDate: null }
			]
		};

		const info = computeLineageInfo(tree);
		expect(info.roleById.get('a')).toBe('lineage');
		expect(info.roleById.get('b')).toBe('lineage');
		expect(info.spousesByLineageId.size).toBe(0);
	});
});
