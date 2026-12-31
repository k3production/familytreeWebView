import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectedPersonSummary } from '#lib/types/people.js';
import type { PeopleBffClient } from '../../add/people-api.js';
import { SearchPersonState } from '../search-person-state.svelte.js';
import SearchPersonTestHost from './SearchPersonTestHost.svelte';

function createMockApi(overrides: Partial<PeopleBffClient> = {}): PeopleBffClient {
	return {
		searchPersons: vi.fn<PeopleBffClient['searchPersons']>().mockResolvedValue([]),
		getPersonById: vi.fn<NonNullable<PeopleBffClient['getPersonById']>>().mockResolvedValue(null),
		createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
			id: 1,
			fullName: 'New',
			dateOfBirth: null,
			sex: null,
			alias: null
		}),
		deletePerson: vi.fn<PeopleBffClient['deletePerson']>().mockResolvedValue(undefined),
		uploadPersonPhoto: vi.fn<PeopleBffClient['uploadPersonPhoto']>().mockResolvedValue({ id: 1 }),
		deletePersonPhoto: vi.fn<PeopleBffClient['deletePersonPhoto']>().mockResolvedValue(undefined),
		createParentChild: vi.fn<PeopleBffClient['createParentChild']>().mockResolvedValue({
			id: 1,
			parentId: 1,
			childId: 2
		}),
		deleteParentChild: vi.fn<PeopleBffClient['deleteParentChild']>().mockResolvedValue(undefined),
		createPartnership: vi.fn<PeopleBffClient['createPartnership']>().mockResolvedValue({
			id: 1,
			personAId: 1,
			personBId: 2,
			status: 'SPOUSE',
			startDate: null,
			endDate: null
		}),
		deletePartnership: vi.fn<PeopleBffClient['deletePartnership']>().mockResolvedValue(undefined),
		...overrides
	};
}

afterEach(() => {
	cleanup();
});

describe('SearchPersonView component flows', () => {
	it('tries ID first when query is numeric, displays match, and opens person page on click', async () => {
		const foundById: ProjectedPersonSummary = {
			id: 42,
			urlId: 'opaque-token-for-42',
			fullName: 'Budi Santoso',
			dateOfBirth: '1970-05-01',
			sex: 'M',
			alias: 'Pak Budi'
		};
		const getPersonById = vi
			.fn<NonNullable<PeopleBffClient['getPersonById']>>()
			.mockResolvedValue(foundById);
		const searchPersons = vi.fn<PeopleBffClient['searchPersons']>().mockResolvedValue([]);
		const onOpenPerson = vi.fn();
		const onOpenTree = vi.fn();

		const state = new SearchPersonState({
			api: createMockApi({ getPersonById, searchPersons }),
			onOpenPerson,
			onOpenTree
		});
		render(SearchPersonTestHost, { state });

		await fireEvent.input(screen.getByLabelText(/ID, Full Name, or Alias/i), {
			target: { value: '42' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

		const result = await screen.findByText('Budi Santoso');
		expect(screen.getByText(/Matched by ID/i)).toBeInTheDocument();
		expect(getPersonById).toHaveBeenCalledWith(42);
		expect(searchPersons).not.toHaveBeenCalled();

		await fireEvent.click(result);
		expect(onOpenPerson).toHaveBeenCalledWith('opaque-token-for-42');

		await fireEvent.click(screen.getByRole('button', { name: /View tree: Budi Santoso/i }));
		expect(onOpenTree).toHaveBeenCalledWith('opaque-token-for-42');
	});

	it('falls back from ID -> fullName -> alias in exact order', async () => {
		const aliasMatch: ProjectedPersonSummary = {
			id: 88,
			fullName: 'Siti Aminah',
			dateOfBirth: '1975',
			sex: 'F',
			alias: '99'
		};
		const getPersonById = vi
			.fn<NonNullable<PeopleBffClient['getPersonById']>>()
			.mockResolvedValue(null);
		const searchPersons = vi.fn<PeopleBffClient['searchPersons']>().mockImplementation((q) => {
			if (q.fullName) return Promise.resolve([]);
			if (q.alias === '99') return Promise.resolve([aliasMatch]);
			return Promise.resolve([]);
		});

		const state = new SearchPersonState({
			api: createMockApi({ getPersonById, searchPersons })
		});
		render(SearchPersonTestHost, { state });

		await fireEvent.input(screen.getByLabelText(/ID, Full Name, or Alias/i), {
			target: { value: '99' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

		expect(await screen.findByText('Siti Aminah')).toBeInTheDocument();
		expect(getPersonById).toHaveBeenCalledWith(99);
		expect(searchPersons).toHaveBeenNthCalledWith(1, { fullName: '99' }, 20);
		expect(searchPersons).toHaveBeenNthCalledWith(2, { alias: '99' }, 20);
	});

	it('suggests adding the person when not found and navigates to Add Family Member when clicked', async () => {
		const onAddPerson = vi.fn();
		const state = new SearchPersonState({
			api: createMockApi(),
			canAddPerson: true,
			onAddPerson
		});
		render(SearchPersonTestHost, { state });

		await fireEvent.input(screen.getByLabelText(/ID, Full Name, or Alias/i), {
			target: { value: 'Unknown Name' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

		await waitFor(() => {
			expect(screen.getByText(/Person not found/i)).toBeInTheDocument();
		});

		await fireEvent.click(screen.getByRole('button', { name: /Add Family Member/i }));
		expect(onAddPerson).toHaveBeenCalledTimes(1);
	});

	it('shows create-family warning when no families exist yet vs select-family warning when families exist', () => {
		const noFamilyState = new SearchPersonState({
			api: createMockApi(),
			hasActiveFamily: false
		});

		const { unmount } = render(SearchPersonTestHost, {
			state: noFamilyState,
			hasAnyFamily: false,
			canCreateFamily: true
		});

		expect(screen.getByText('No family found. Please create a family first.')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Create Family/i })).toHaveAttribute(
			'href',
			'/settings/families'
		);
		unmount();

		render(SearchPersonTestHost, {
			state: noFamilyState,
			hasAnyFamily: true,
			canCreateFamily: true
		});

		expect(
			screen.getByText(/Please select an active family from the sidebar/i)
		).toBeInTheDocument();
	});
});
