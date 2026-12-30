import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree } from '#lib/types/tree.js';
import { computeFullFamilyDownDepth, computeTopAncestorBranches } from '../top-ancestors.js';

function makeNode(id: string, fullName: string, sex: 'M' | 'F' | null, generationOffset: number) {
	return {
		id,
		fullName,
		alias: null,
		sex,
		birthYear: null,
		deathYear: null,
		isDeceased: false,
		generationOffset,
		birthOrder: 0
	};
}

describe('computeTopAncestorBranches', () => {
	it('returns empty array when root has no ancestors', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [makeNode('root', 'Root', 'M', 0), makeNode('child', 'Child', 'F', 1)],
			parentChildEdges: [{ parentId: 'root', childId: 'child' }],
			partnershipEdges: []
		};
		expect(computeTopAncestorBranches(tree)).toEqual([]);
	});

	it('collapses a married top-level couple into a single branch and separates distinct lines', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'diaz',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				makeNode('diaz', 'Diaz', 'M', 0),
				makeNode('gp-p1', 'Kakek Paternal', 'M', -2),
				makeNode('gp-p2', 'Nenek Paternal', 'F', -2),
				makeNode('gp-m1', 'Kakek Maternal', 'M', -2),
				makeNode('gp-m2', 'Nenek Maternal', 'F', -2)
			],
			parentChildEdges: [],
			partnershipEdges: [
				{
					personAId: 'gp-p1',
					personBId: 'gp-p2',
					status: 'SPOUSE',
					startDate: null,
					endDate: null
				},
				{
					personAId: 'gp-m1',
					personBId: 'gp-m2',
					status: 'SPOUSE',
					startDate: null,
					endDate: null
				}
			]
		};

		const branches = computeTopAncestorBranches(tree);
		expect(branches).toHaveLength(2);
		expect(branches[0]).toEqual({
			primaryId: 'gp-m1',
			label: 'Kakek Maternal & Nenek Maternal',
			generationOffset: -2
		});
		expect(branches[1]).toEqual({
			primaryId: 'gp-p1',
			label: 'Kakek Paternal & Nenek Paternal',
			generationOffset: -2
		});
	});
});

describe('computeFullFamilyDownDepth', () => {
	it('ensures enough depth to keep the original person and their children visible, clamped to maxDepth', () => {
		expect(computeFullFamilyDownDepth(-2, 5, 20)).toBe(5);
		expect(computeFullFamilyDownDepth(-4, 3, 20)).toBe(6);
		expect(computeFullFamilyDownDepth(-19, 5, 20)).toBe(20);
	});
});
