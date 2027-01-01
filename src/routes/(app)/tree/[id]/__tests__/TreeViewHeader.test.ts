import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import { TreePageState } from '../tree-state.svelte.js';
import TreeViewTestHost from './TreeViewTestHost.svelte';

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

const sampleTree: ProjectedFamilyTree = {
	rootPersonId: 'tok_ancestor',
	upDepth: 5,
	downDepth: 5,
	maxDepth: 20,
	nodes: [
		makeNode('tok_ancestor', 'Kakek Santoso', -1, 0),
		makeNode('tok_budi', 'Budi Santoso', 0, 1),
		makeNode('tok_adi', 'Adi Santoso', 1, 2)
	],
	parentChildEdges: [
		{ parentId: 'tok_ancestor', childId: 'tok_budi' },
		{ parentId: 'tok_budi', childId: 'tok_adi' }
	],
	partnershipEdges: []
};

afterEach(() => {
	cleanup();
});

describe('TreeView header navigation and TreePageState fromProfile flow', () => {
	it('renders Back to Search and Back to Profile when opened from a profile', () => {
		const state = new TreePageState({
			getTree: () => ({ ...sampleTree, rootPersonId: 'tok_budi' }),
			getFocusPersonId: () => null,
			getFromProfile: () => true,
			onNavigateTree: vi.fn(),
			onOpenProfile: vi.fn()
		});
		state.setViewMode('list');

		render(TreeViewTestHost, { state });

		const backToSearch = screen.getByRole('link', { name: /Back to Search/i });
		const backToProfile = screen.getByRole('link', { name: /Back to Profile/i });

		expect(backToSearch).toHaveAttribute('href', '/people/search');
		expect(backToProfile).toHaveAttribute('href', '/people/tok_budi');
		expect(
			backToSearch.compareDocumentPosition(backToProfile) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('renders View Profile when not opened from a profile', () => {
		const state = new TreePageState({
			getTree: () => ({ ...sampleTree, rootPersonId: 'tok_budi' }),
			getFocusPersonId: () => null,
			getFromProfile: () => false,
			onNavigateTree: vi.fn(),
			onOpenProfile: vi.fn()
		});
		state.setViewMode('list');

		render(TreeViewTestHost, { state });

		const viewProfile = screen.getByRole('link', { name: /^View Profile$/i });
		expect(viewProfile).toHaveAttribute('href', '/people/tok_budi');
		expect(screen.queryByRole('link', { name: /Back to Profile/i })).not.toBeInTheDocument();
	});

	it('targets focusPersonId in Full Family view so Back to Profile returns to the original person', () => {
		const state = new TreePageState({
			getTree: () => sampleTree,
			getFocusPersonId: () => 'tok_budi',
			getFromProfile: () => true,
			onNavigateTree: vi.fn(),
			onOpenProfile: vi.fn()
		});
		state.setViewMode('list');

		render(TreeViewTestHost, { state });

		const backToProfile = screen.getByRole('link', { name: /Back to Profile/i });
		expect(backToProfile).toHaveAttribute('href', '/people/tok_budi');
	});

	it('preserves fromProfile on depth changes, Full Family, and returning to focused person, but clears on centering another relative', () => {
		const onNavigateTree = vi.fn();
		const state = new TreePageState({
			getTree: () => sampleTree,
			getFocusPersonId: () => 'tok_budi',
			getFromProfile: () => true,
			onNavigateTree,
			onOpenProfile: vi.fn()
		});

		state.changeDepth(6, 7);
		expect(onNavigateTree).toHaveBeenLastCalledWith('tok_ancestor', 6, 7, 'tok_budi', true);

		state.openFullFamily({
			primaryId: 'tok_ancestor',
			label: 'Kakek Santoso',
			generationOffset: -1
		});
		expect(onNavigateTree).toHaveBeenLastCalledWith('tok_ancestor', 5, 5, 'tok_budi', true);

		// Returning to the focused person keeps fromProfile = true
		state.centerOnPerson('tok_budi');
		expect(onNavigateTree).toHaveBeenLastCalledWith('tok_budi', 5, 5, null, true);

		// Centering on a different person clears fromProfile
		state.centerOnPerson('tok_adi');
		expect(onNavigateTree).toHaveBeenLastCalledWith('tok_adi', 5, 5, null, false);
	});
});
