import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
	ProjectedPersonDetail,
	ProjectedPersonParentChild,
	ProjectedPersonPartnership
} from '#lib/types/people.js';
import type { PeopleBffClient } from '../../add/people-api.js';
import { PersonDetailState } from '../person-detail-state.svelte.js';
import PersonDetailTestHost from './PersonDetailTestHost.svelte';

const basePerson: ProjectedPersonDetail = {
	id: 42,
	fullName: 'Budi Santoso',
	dateOfBirth: '1970-05-01',
	dateOfDeath: '',
	placeOfBirth: 'Jakarta',
	sex: 'M',
	alias: 'Pak Budi',
	address: 'Jl. Merdeka 1',
	piiVisibility: 'MASKED',
	photoId: 501
};

const baseParents: ProjectedPersonParentChild[] = [
	{
		relationshipId: 701,
		person: { id: 10, fullName: 'Ayah Santoso', dateOfBirth: '1945', sex: 'M', alias: null }
	}
];

const baseChildren: ProjectedPersonParentChild[] = [];

const basePartnerships: ProjectedPersonPartnership[] = [
	{
		relationshipId: 901,
		person: { id: 30, fullName: 'Siti Rahayu', dateOfBirth: '1972', sex: 'F', alias: 'Bu Siti' },
		status: 'SPOUSE',
		startDate: '1995-06-10',
		endDate: ''
	}
];

function createMockApi(overrides: Partial<PeopleBffClient> = {}): PeopleBffClient {
	return {
		searchPersons: vi.fn<PeopleBffClient['searchPersons']>().mockResolvedValue([]),
		createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
			id: 200,
			fullName: 'Quick Added',
			dateOfBirth: null,
			sex: 'F',
			alias: null
		}),
		updatePerson: vi.fn<NonNullable<PeopleBffClient['updatePerson']>>().mockResolvedValue({
			id: 42,
			fullName: 'Budi Santoso Updated',
			dateOfBirth: '1970-05-01',
			sex: 'M',
			alias: 'Pak Budi'
		}),
		deletePerson: vi.fn<PeopleBffClient['deletePerson']>().mockResolvedValue(undefined),
		uploadPersonPhoto: vi.fn<PeopleBffClient['uploadPersonPhoto']>().mockResolvedValue({ id: 502 }),
		deletePersonPhoto: vi.fn<PeopleBffClient['deletePersonPhoto']>().mockResolvedValue(undefined),
		createParentChild: vi.fn<PeopleBffClient['createParentChild']>().mockResolvedValue({
			id: 702,
			parentId: 42,
			childId: 20
		}),
		deleteParentChild: vi.fn<PeopleBffClient['deleteParentChild']>().mockResolvedValue(undefined),
		createPartnership: vi.fn<PeopleBffClient['createPartnership']>().mockResolvedValue({
			id: 902,
			personAId: 42,
			personBId: 31,
			status: 'SPOUSE',
			startDate: null,
			endDate: null
		}),
		updatePartnership: vi
			.fn<NonNullable<PeopleBffClient['updatePartnership']>>()
			.mockResolvedValue({
				id: 901,
				personAId: 42,
				personBId: 30,
				status: 'EX_SPOUSE',
				startDate: '1995-06-10',
				endDate: '2010-01-01'
			}),
		deletePartnership: vi.fn<PeopleBffClient['deletePartnership']>().mockResolvedValue(undefined),
		...overrides
	};
}

afterEach(() => {
	cleanup();
});

describe('PersonDetailView component flows', () => {
	it('renders read-only in view mode by default and toggles edit mode from top-right Edit button', async () => {
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		// View mode: inputs are disabled and Save button is not shown
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i)).toBeDisabled();
		expect(
			screen.getByLabelText<HTMLInputElement>(/Date of Birth/i, { selector: 'input' }).value
		).toBe('01/05/1970');
		expect(screen.queryByRole('button', { name: /^Save$/i })).not.toBeInTheDocument();

		// Click top-right Edit button
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

		// Edit mode: inputs enabled, Save button shown but disabled until a change is made
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i)).toBeEnabled();
		expect(screen.getByRole('button', { name: /^Save$/i })).toBeDisabled();
	});

	it('enables Save only when there is a change and disables it again if reverted', async () => {
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		const saveBtn = screen.getByRole('button', { name: /^Save$/i });
		const aliasInput = screen.getByLabelText<HTMLInputElement>(/Alias/i);

		expect(saveBtn).toBeDisabled();

		// Make a change -> Save becomes enabled
		await fireEvent.input(aliasInput, { target: { value: 'Mas Budi' } });
		expect(saveBtn).toBeEnabled();

		// Revert to original value -> Save becomes disabled again
		await fireEvent.input(aliasInput, { target: { value: 'Pak Budi' } });
		expect(saveBtn).toBeDisabled();
	});

	it('saves person and relationship edits, calls PUT APIs, and returns to view mode', async () => {
		const updatePerson = vi.fn<NonNullable<PeopleBffClient['updatePerson']>>().mockResolvedValue({
			id: 42,
			fullName: 'Budi Santoso Jr',
			dateOfBirth: '1970-05-01',
			sex: 'M',
			alias: 'Pak Budi'
		});
		const updatePartnership = vi
			.fn<NonNullable<PeopleBffClient['updatePartnership']>>()
			.mockResolvedValue({
				id: 901,
				personAId: 42,
				personBId: 30,
				status: 'EX_SPOUSE',
				startDate: '1995-06-10',
				endDate: null
			});

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi({ updatePerson, updatePartnership })
		});
		render(PersonDetailTestHost, { state });

		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Budi Santoso Jr' }
		});
		await fireEvent.change(screen.getByLabelText(/^Status$/i), {
			target: { value: 'EX_SPOUSE' }
		});

		const saveBtn = screen.getByRole('button', { name: /^Save$/i });
		expect(saveBtn).toBeEnabled();
		await fireEvent.click(saveBtn);

		await waitFor(() => {
			expect(screen.getByText(/Family member updated successfully/i)).toBeInTheDocument();
		});

		expect(updatePerson).toHaveBeenCalledWith(
			42,
			expect.objectContaining({ fullName: 'Budi Santoso Jr' })
		);
		expect(updatePartnership).toHaveBeenCalledWith(
			901,
			expect.objectContaining({ status: 'EX_SPOUSE', startDate: '1995-06-10' })
		);
		// Returned to read-only view mode
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i)).toBeDisabled();
	});

	it('cancel edit reverts unsaved changes and exits edit mode', async () => {
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Unsaved Edit' }
		});

		await fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));

		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i).value).toBe('Budi Santoso');
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i)).toBeDisabled();
	});
});
