import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import FanChartCanvasTestHost from './FanChartCanvasTestHost.svelte';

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

describe('FanChartCanvas', () => {
	it('renders center root and descendant wedges with accessible labels and fires onselect', async () => {
		const onselect = vi.fn();
		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [
				makeNode('root', 'Budi Santoso', 0, 0),
				makeNode('childA', 'Adi Santoso', 1, 1),
				makeNode('grandA1', 'Deni Santoso', 2, 2)
			],
			parentChildEdges: [
				{ parentId: 'root', childId: 'childA' },
				{ parentId: 'childA', childId: 'grandA1' }
			],
			partnershipEdges: []
		};

		render(FanChartCanvasTestHost, { tree, focusPersonId: 'grandA1', onselect });

		expect(
			screen.getByRole('img', { name: 'Concentric family tree fan chart' })
		).toBeInTheDocument();

		const wedge = screen.getByRole('button', { name: /Deni Santoso/ });
		await fireEvent.click(wedge);
		expect(onselect).toHaveBeenCalledWith('grandA1');

		const center = screen.getByRole('button', { name: /Budi Santoso/ });
		await fireEvent.keyDown(center, { key: 'Enter' });
		expect(onselect).toHaveBeenCalledWith('root');
	});
});
