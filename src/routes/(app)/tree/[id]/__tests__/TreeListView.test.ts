import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import TreeListViewTestHost from './TreeListViewTestHost.svelte';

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

afterEach(() => {
	cleanup();
});

describe('TreeListView', () => {
	it('nests spouses of root and direct descendants with badges and omits spouse relatives', () => {
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'budi',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				makeNode('budi', 'Budi Santoso', 0, 0),
				makeNode('rina', 'Rina Wijaya', 0, 1),
				makeNode('adi', 'Adi Santoso', 1, 2),
				makeNode('siti', 'Siti Aminah', 1, 3),
				makeNode('dewi', 'Dewi Lestari', 1, 4),
				makeNode('inLawParent', 'In-Law Parent', -1, 5)
			],
			parentChildEdges: [
				{ parentId: 'budi', childId: 'adi' },
				{ parentId: 'rina', childId: 'adi' },
				{ parentId: 'inLawParent', childId: 'rina' }
			],
			partnershipEdges: [
				{
					personAId: 'budi',
					personBId: 'rina',
					status: 'SPOUSE',
					startDate: '1998-01-01',
					endDate: null
				},
				{
					personAId: 'adi',
					personBId: 'siti',
					status: 'SPOUSE',
					startDate: '2022-01-01',
					endDate: null
				},
				{
					personAId: 'adi',
					personBId: 'dewi',
					status: 'EX_SPOUSE',
					startDate: '2018-01-01',
					endDate: '2020-01-01'
				}
			]
		};

		render(TreeListViewTestHost, { tree, locale: 'en' });

		expect(
			screen.getByRole('group', { name: 'Rina Wijaya, Spouse of Budi Santoso' })
		).toBeInTheDocument();
		expect(
			screen.getByRole('group', { name: 'Siti Aminah, Spouse of Adi Santoso' })
		).toBeInTheDocument();
		expect(
			screen.getByRole('group', { name: 'Dewi Lestari, Former spouse of Adi Santoso' })
		).toBeInTheDocument();
		expect(screen.queryByText('In-Law Parent')).not.toBeInTheDocument();
	});
});
