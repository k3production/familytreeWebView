import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree } from '#lib/types/tree.js';
import { adaptTreeToFamilyChart, compareFamilyChartChildren } from '../family-chart-adapter.js';
import { partnershipKey } from '../tree-visuals.js';

describe('adaptTreeToFamilyChart', () => {
	it('sorts spouses (SPOUSE before EX_SPOUSE, then startDate) and children by birthOrder (oldest left, undated right)', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'budi',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				{
					id: 'budi',
					fullName: 'Budi Santoso',
					alias: null,
					sex: 'M',
					birthYear: '1978',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0,
					birthOrder: 0
				},
				{
					id: 'ex',
					fullName: 'Dewi Lestari',
					alias: null,
					sex: 'F',
					birthYear: '1979',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0,
					birthOrder: 1
				},
				{
					id: 'wife2',
					fullName: 'Siti Aminah',
					alias: null,
					sex: 'F',
					birthYear: '1984',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0,
					birthOrder: 3
				},
				{
					id: 'wife1',
					fullName: 'Rina Wijaya',
					alias: null,
					sex: 'F',
					birthYear: '1980',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0,
					birthOrder: 2
				},
				{
					id: 'childUnknownDobHighId',
					fullName: 'Zara',
					alias: null,
					sex: null,
					birthYear: null,
					deathYear: null,
					isDeceased: false,
					generationOffset: 1,
					birthOrder: 7
				},
				{
					id: 'childUnknownDobLowId',
					fullName: 'Nadia',
					alias: null,
					sex: null,
					birthYear: null,
					deathYear: null,
					isDeceased: false,
					generationOffset: 1,
					birthOrder: 6
				},
				{
					id: 'child2001',
					fullName: 'Candra',
					alias: null,
					sex: 'M',
					birthYear: '2001',
					deathYear: null,
					isDeceased: false,
					generationOffset: 1,
					birthOrder: 5
				},
				{
					id: 'child1999',
					fullName: 'Adi',
					alias: null,
					sex: 'M',
					birthYear: '1999',
					deathYear: null,
					isDeceased: false,
					generationOffset: 1,
					birthOrder: 4
				}
			],
			parentChildEdges: [
				{ parentId: 'budi', childId: 'childUnknownDobHighId' },
				{ parentId: 'wife1', childId: 'childUnknownDobHighId' },
				{ parentId: 'budi', childId: 'childUnknownDobLowId' },
				{ parentId: 'wife1', childId: 'childUnknownDobLowId' },
				{ parentId: 'budi', childId: 'child2001' },
				{ parentId: 'wife1', childId: 'child2001' },
				{ parentId: 'budi', childId: 'child1999' },
				{ parentId: 'wife1', childId: 'child1999' }
			],
			partnershipEdges: [
				{
					personAId: 'budi',
					personBId: 'ex',
					status: 'EX_SPOUSE',
					startDate: '1995-02-01',
					endDate: '1997-09-12'
				},
				{
					personAId: 'budi',
					personBId: 'wife2',
					status: 'SPOUSE',
					startDate: '2004-03-15',
					endDate: null
				},
				{
					personAId: 'budi',
					personBId: 'wife1',
					status: 'SPOUSE',
					startDate: '1998-06-10',
					endDate: null
				}
			]
		};

		const adapted = adaptTreeToFamilyChart(tree);
		expect(adapted.mainId).toBe('budi');

		const budiDatum = adapted.data.find((d) => d.id === 'budi')!;
		expect(budiDatum.rels.spouses).toEqual(['wife1', 'wife2', 'ex']);
		expect(budiDatum.rels.children).toEqual([
			'child1999',
			'child2001',
			'childUnknownDobLowId',
			'childUnknownDobHighId'
		]);

		const childDatums = adapted.data.filter((d) => d.id.startsWith('child'));
		expect([...childDatums].sort(compareFamilyChartChildren).map((d) => d.id)).toEqual([
			'child1999',
			'child2001',
			'childUnknownDobLowId',
			'childUnknownDobHighId'
		]);

		const unknownSexDatum = adapted.data.find((d) => d.id === 'childUnknownDobLowId')!;
		expect(unknownSexDatum.data.rawSex).toBeNull();
		expect(unknownSexDatum.rels.parents).toEqual(['budi', 'wife1']);

		expect(adapted.partnershipMap.get(partnershipKey('budi', 'ex'))?.status).toBe('EX_SPOUSE');
	});
});
