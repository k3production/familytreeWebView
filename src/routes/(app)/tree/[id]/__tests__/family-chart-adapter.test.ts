import { describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree } from '#lib/types/tree.js';
import { adaptTreeToFamilyChart } from '../family-chart-adapter.js';
import { partnershipKey } from '../tree-visuals.js';

describe('adaptTreeToFamilyChart', () => {
	it('sorts spouses (SPOUSE before EX_SPOUSE, then startDate) and children (birthYear, unknown last)', () => {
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
					generationOffset: 0
				},
				{
					id: 'ex',
					fullName: 'Dewi Lestari',
					alias: null,
					sex: 'F',
					birthYear: '1979',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0
				},
				{
					id: 'wife2',
					fullName: 'Siti Aminah',
					alias: null,
					sex: 'F',
					birthYear: '1984',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0
				},
				{
					id: 'wife1',
					fullName: 'Rina Wijaya',
					alias: null,
					sex: 'F',
					birthYear: '1980',
					deathYear: null,
					isDeceased: false,
					generationOffset: 0
				},
				{
					id: 'childUnknownDob',
					fullName: 'Nadia',
					alias: null,
					sex: null,
					birthYear: null,
					deathYear: null,
					isDeceased: false,
					generationOffset: 1
				},
				{
					id: 'child2001',
					fullName: 'Candra',
					alias: null,
					sex: 'M',
					birthYear: '2001',
					deathYear: null,
					isDeceased: false,
					generationOffset: 1
				},
				{
					id: 'child1999',
					fullName: 'Adi',
					alias: null,
					sex: 'M',
					birthYear: '1999',
					deathYear: null,
					isDeceased: false,
					generationOffset: 1
				}
			],
			parentChildEdges: [
				{ parentId: 'budi', childId: 'childUnknownDob' },
				{ parentId: 'wife1', childId: 'childUnknownDob' },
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
		expect(budiDatum.rels.children).toEqual(['child1999', 'child2001', 'childUnknownDob']);

		const unknownSexDatum = adapted.data.find((d) => d.id === 'childUnknownDob')!;
		expect(unknownSexDatum.data.rawSex).toBeNull();
		expect(unknownSexDatum.rels.parents).toEqual(['budi', 'wife1']);

		expect(adapted.partnershipMap.get(partnershipKey('budi', 'ex'))?.status).toBe('EX_SPOUSE');
	});
});
