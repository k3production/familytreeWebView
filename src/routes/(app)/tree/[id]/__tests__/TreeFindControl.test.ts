import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectedTreeNode } from '#lib/types/tree.js';
import TreeFindControlTestHost from './TreeFindControlTestHost.svelte';

const sampleNodes: ProjectedTreeNode[] = [
	{
		id: 'p1',
		fullName: 'Budi Santoso',
		alias: 'Pak Budi',
		sex: 'M',
		birthYear: '1950',
		deathYear: null,
		isDeceased: false,
		generationOffset: 0,
		birthOrder: 0
	},
	{
		id: 'p2',
		fullName: 'Siti Aminah',
		alias: 'Bu Siti',
		sex: 'F',
		birthYear: '1975',
		deathYear: null,
		isDeceased: false,
		generationOffset: 1,
		birthOrder: 1
	},
	{
		id: 'p3',
		fullName: 'Adi Wijaya',
		alias: null,
		sex: 'M',
		birthYear: '2000',
		deathYear: null,
		isDeceased: false,
		generationOffset: 2,
		birthOrder: 2
	}
];

afterEach(() => {
	cleanup();
});

describe('TreeFindControl', () => {
	it('filters nodes by name or alias and jumps on click', async () => {
		const onjump = vi.fn();
		const onclose = vi.fn();

		render(TreeFindControlTestHost, { nodes: sampleNodes, onjump, onclose });

		const input = screen.getByRole('combobox', { name: 'Find in tree' });
		await fireEvent.input(input, { target: { value: 'bu siti' } });

		const option = screen.getByRole('button', { name: /Siti Aminah/ });
		await fireEvent.click(option);

		expect(onjump).toHaveBeenCalledWith('p2');
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it('supports keyboard navigation and Enter selection', async () => {
		const onjump = vi.fn();
		const onclose = vi.fn();

		render(TreeFindControlTestHost, { nodes: sampleNodes, onjump, onclose });

		const input = screen.getByRole('combobox', { name: 'Find in tree' });
		await fireEvent.input(input, { target: { value: 'i' } });

		await fireEvent.keyDown(input, { key: 'ArrowDown' });
		await fireEvent.keyDown(input, { key: 'Enter' });

		expect(onjump).toHaveBeenCalledTimes(1);
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it('shows an accessible empty message when nothing matches and closes on Escape', async () => {
		const onjump = vi.fn();
		const onclose = vi.fn();

		render(TreeFindControlTestHost, { nodes: sampleNodes, onjump, onclose });

		const input = screen.getByRole('combobox', { name: 'Find in tree' });
		await fireEvent.input(input, { target: { value: 'zzzzz' } });

		expect(screen.getByRole('status')).toHaveTextContent('No matching people in this tree.');

		await fireEvent.keyDown(input, { key: 'Escape' });
		expect(onclose).toHaveBeenCalledTimes(1);
	});
});
