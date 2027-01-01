import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
	ProjectedPersonDetail,
	ProjectedPersonParentChild,
	ProjectedPersonPartnership,
	ProjectedPersonSibling,
	RelationshipSuggestion
} from '#lib/types/people.js';
import { BffClientError, type PeopleBffClient } from '../../add/people-api.js';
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

	it('renders relationship suggestions and applies a direct partnership suggestion in view mode', async () => {
		const createPartnership = vi.fn<PeopleBffClient['createPartnership']>().mockResolvedValue({
			id: 950,
			personAId: 42,
			personBId: 35,
			status: 'SPOUSE',
			startDate: null,
			endDate: null
		});

		const suggestions: RelationshipSuggestion[] = [
			{
				id: 'partnership:35:42',
				kind: 'ADD_PARTNERSHIP',
				scope: 'DIRECT',
				sourcePerson: {
					id: 42,
					fullName: 'Budi Santoso',
					dateOfBirth: '1970-05-01',
					sex: 'M',
					alias: 'Pak Budi'
				},
				targetPerson: {
					id: 35,
					fullName: 'Dewi Lestari',
					dateOfBirth: '1974',
					sex: 'F',
					alias: null
				},
				suggestedStatus: 'SPOUSE',
				reasonKind: 'CO_PARENT',
				reasonContextNames: ['Diaz']
			}
		];

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions,
			canEditRelationships: true,
			api: createMockApi({ createPartnership })
		});
		render(PersonDetailTestHost, { state });

		expect(screen.getByRole('heading', { name: /Suggested Relationships/i })).toBeInTheDocument();
		expect(screen.getByText(/Co-parent of Diaz/i)).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));

		await waitFor(() => {
			expect(createPartnership).toHaveBeenCalledWith({
				personAId: 42,
				personBId: 35,
				status: 'SPOUSE'
			});
		});

		expect(
			screen.queryByRole('heading', { name: /Suggested Relationships/i })
		).not.toBeInTheDocument();
		expect(screen.getByText(/Suggested relationship added successfully/i)).toBeInTheDocument();
		// Newly added partner now appears in the partnerships list
		expect(screen.getByRole('button', { name: /Dewi Lestari/i })).toBeInTheDocument();
	});

	it('applies an indirect parent suggestion without altering current person rows', async () => {
		const createParentChild = vi.fn<PeopleBffClient['createParentChild']>().mockResolvedValue({
			id: 777,
			parentId: 30,
			childId: 99
		});

		const suggestions: RelationshipSuggestion[] = [
			{
				id: 'parent-child:30:99',
				kind: 'ADD_PARENT',
				scope: 'INDIRECT',
				sourcePerson: {
					id: 30,
					fullName: 'Siti Rahayu',
					dateOfBirth: '1972',
					sex: 'F',
					alias: 'Bu Siti'
				},
				targetPerson: { id: 99, fullName: 'Anak Budi', dateOfBirth: '2000', sex: 'M', alias: null },
				reasonKind: 'CHILD_MISSING_PARTNER_PARENT',
				reasonContextNames: ['Budi Santoso'],
				reasonPartnerStatus: 'SPOUSE'
			}
		];

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions,
			canEditRelationships: true,
			api: createMockApi({ createParentChild })
		});
		render(PersonDetailTestHost, { state });

		expect(screen.getByText(/Related members/i)).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));

		await waitFor(() => {
			expect(createParentChild).toHaveBeenCalledWith({
				parentId: 30,
				childId: 99
			});
		});

		// Current person's parents list remains unchanged (still only Ayah Santoso)
		expect(state.parentRows).toHaveLength(1);
		expect(state.suggestions).toHaveLength(0);
	});

	it('hides suggestions panel when user lacks relationship write permission and supports dismiss', async () => {
		const suggestion: RelationshipSuggestion = {
			id: 'parent-child:11:42',
			kind: 'ADD_PARENT',
			scope: 'DIRECT',
			sourcePerson: { id: 11, fullName: 'Ibu Santoso', dateOfBirth: '1948', sex: 'F', alias: null },
			targetPerson: {
				id: 42,
				fullName: 'Budi Santoso',
				dateOfBirth: '1970-05-01',
				sex: 'M',
				alias: 'Pak Budi'
			},
			reasonKind: 'PARENT_PARTNER',
			reasonContextNames: ['Ayah Santoso'],
			reasonPartnerStatus: 'SPOUSE'
		};

		const readOnlyState = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions: [suggestion],
			canEditRelationships: false,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state: readOnlyState });
		expect(
			screen.queryByRole('heading', { name: /Suggested Relationships/i })
		).not.toBeInTheDocument();
		cleanup();

		const editableState = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions: [suggestion],
			canEditRelationships: true,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state: editableState });
		expect(screen.getByRole('heading', { name: /Suggested Relationships/i })).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: /^Dismiss$/i }));
		expect(
			screen.queryByRole('heading', { name: /Suggested Relationships/i })
		).not.toBeInTheDocument();
	});

	it('handles 409 conflict and 401 unauthorized gracefully when applying suggestions', async () => {
		const onUnauthorized = vi.fn();
		const createParentChild = vi
			.fn<PeopleBffClient['createParentChild']>()
			.mockRejectedValueOnce(new BffClientError(409, 'CONFLICT', 'Already exists'))
			.mockRejectedValueOnce(new BffClientError(401, 'UNAUTHORIZED', 'Unauthorized'));

		const suggestions: RelationshipSuggestion[] = [
			{
				id: 'parent-child:11:42',
				kind: 'ADD_PARENT',
				scope: 'DIRECT',
				sourcePerson: {
					id: 11,
					fullName: 'Ibu Santoso',
					dateOfBirth: '1948',
					sex: 'F',
					alias: null
				},
				targetPerson: {
					id: 42,
					fullName: 'Budi Santoso',
					dateOfBirth: '1970-05-01',
					sex: 'M',
					alias: 'Pak Budi'
				},
				reasonKind: 'PARENT_PARTNER',
				reasonContextNames: ['Ayah Santoso'],
				reasonPartnerStatus: 'SPOUSE'
			},
			{
				id: 'parent-child:42:99',
				kind: 'ADD_CHILD',
				scope: 'DIRECT',
				sourcePerson: {
					id: 42,
					fullName: 'Budi Santoso',
					dateOfBirth: '1970-05-01',
					sex: 'M',
					alias: 'Pak Budi'
				},
				targetPerson: { id: 99, fullName: 'Anak Budi', dateOfBirth: '2000', sex: 'M', alias: null },
				reasonKind: 'PARTNER_CHILD',
				reasonContextNames: ['Siti Rahayu'],
				reasonPartnerStatus: 'SPOUSE'
			}
		];

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions,
			canEditRelationships: true,
			onUnauthorized,
			api: createMockApi({ createParentChild })
		});

		await state.acceptSuggestion('parent-child:11:42');
		expect(state.suggestions).toHaveLength(1);
		expect(state.suggestionBannerKey).toBe('people.detail.suggestions.alreadyExists');

		await state.acceptSuggestion('parent-child:42:99');
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
	});

	it('renders read-only derived siblings with half-sibling badge, derived notice, and edit-mode warning', async () => {
		const onOpenRelatedPerson = vi.fn();
		const siblings: ProjectedPersonSibling[] = [
			{
				person: {
					id: 51,
					urlId: 'opaque-token-for-51',
					fullName: 'Ani Santoso',
					dateOfBirth: '1973',
					sex: 'F',
					alias: 'Mbak Ani'
				},
				sharedParentIds: [10, 11],
				isHalfSibling: false
			},
			{
				person: { id: 52, fullName: 'Doni Santoso', dateOfBirth: '1978', sex: 'M', alias: null },
				sharedParentIds: [10],
				isHalfSibling: true
			}
		];

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			siblings,
			onOpenRelatedPerson,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		// Derived notice & read-only badge visible in view mode
		expect(screen.getByText(/Read-only/i)).toBeInTheDocument();
		expect(screen.getByText(/Derived automatically from shared parents/i)).toBeInTheDocument();

		// Edit-mode post-save warning hidden in view mode
		expect(
			screen.queryByText(
				/will not update this read-only siblings list until after you finish saving/i
			)
		).not.toBeInTheDocument();

		// Siblings and half-sibling badge rendered
		const fullSiblingBtn = screen.getByRole('button', { name: 'Ani Santoso' });
		const halfSiblingBtn = screen.getByRole('button', { name: 'Doni Santoso' });
		expect(fullSiblingBtn).toBeInTheDocument();
		expect(halfSiblingBtn).toBeInTheDocument();
		expect(screen.getAllByText(/Half-sibling/i)).toHaveLength(1);

		// Clicking sibling in view mode navigates to their profile using the opaque urlId
		await fireEvent.click(fullSiblingBtn);
		expect(onOpenRelatedPerson).toHaveBeenCalledWith('opaque-token-for-51');

		// Enter edit mode -> post-save warning appears and sibling links become plain text
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		expect(
			screen.getByText(
				/will not update this read-only siblings list until after you finish saving/i
			)
		).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Ani Santoso' })).not.toBeInTheDocument();
		expect(screen.getByText('Ani Santoso')).toBeInTheDocument();
	});

	it('shows appropriate empty state for siblings when no parents vs. parents with no other children', () => {
		const noParentsState = new PersonDetailState({
			person: basePerson,
			parents: [],
			children: [],
			partnerships: [],
			siblings: [],
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state: noParentsState });
		expect(screen.getByText(/No parents linked yet/i)).toBeInTheDocument();

		cleanup();

		const withParentsState = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: [],
			partnerships: [],
			siblings: [],
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state: withParentsState });
		expect(screen.getByText(/No siblings found for the linked parents/i)).toBeInTheDocument();
	});

	it('invokes onParentsChanged when parents are modified on save or via direct ADD_PARENT suggestion', async () => {
		const onParentsChanged = vi.fn();
		const createParentChild = vi.fn<PeopleBffClient['createParentChild']>().mockResolvedValue({
			id: 710,
			parentId: 11,
			childId: 42
		});

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			siblings: [],
			onParentsChanged,
			api: createMockApi({ createParentChild })
		});

		// Saving only a non-parent field does NOT invoke onParentsChanged
		state.toggleEditMode();
		state.alias = 'Mas Budi';
		expect(await state.save()).toBe(true);
		expect(onParentsChanged).not.toHaveBeenCalled();

		// Adding a parent and saving invokes onParentsChanged('save')
		state.toggleEditMode();
		state.addRow('parent');
		const addedRowId = state.parentRows[state.parentRows.length - 1].rowId;
		state.selectPersonForRow('parent', addedRowId, {
			id: 11,
			fullName: 'Ibu Santoso',
			dateOfBirth: '1948',
			sex: 'F',
			alias: null
		});
		expect(await state.save()).toBe(true);
		expect(onParentsChanged).toHaveBeenCalledTimes(1);
		expect(onParentsChanged).toHaveBeenCalledWith('save');

		// Accepting a direct ADD_PARENT suggestion invokes onParentsChanged('suggestion')
		const suggestionState = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			suggestions: [
				{
					id: 'parent-child:12:42',
					kind: 'ADD_PARENT',
					scope: 'DIRECT',
					sourcePerson: {
						id: 12,
						fullName: 'Ibu Kedua',
						dateOfBirth: '1949',
						sex: 'F',
						alias: null
					},
					targetPerson: {
						id: 42,
						fullName: 'Budi Santoso',
						dateOfBirth: '1970-05-01',
						sex: 'M',
						alias: 'Pak Budi'
					},
					reasonKind: 'PARENT_PARTNER',
					reasonContextNames: ['Ayah Santoso'],
					reasonPartnerStatus: 'SPOUSE'
				}
			],
			canEditRelationships: true,
			onParentsChanged,
			api: createMockApi({ createParentChild })
		});

		expect(await suggestionState.acceptSuggestion('parent-child:12:42')).toBe(true);
		expect(onParentsChanged).toHaveBeenCalledTimes(2);
		expect(onParentsChanged).toHaveBeenLastCalledWith('suggestion');
	});

	it('clears child search state after quick add and does not leak search text across person transitions', async () => {
		const createPerson = vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
			id: 101,
			fullName: 'Made Subrata',
			dateOfBirth: null,
			sex: 'M',
			alias: null
		});

		const ketutState = new PersonDetailState({
			person: {
				...basePerson,
				id: 100,
				fullName: 'Ketut Manda'
			},
			parents: [
				{
					relationshipId: 700,
					person: { id: 90, fullName: 'Parent Ketut', dateOfBirth: null, sex: 'M', alias: null }
				}
			],
			children: [],
			partnerships: [],
			api: createMockApi({ createPerson })
		});

		const { rerender } = render(PersonDetailTestHost, { state: ketutState, debounceMs: 0 });

		// Enter edit mode on Ketut Manda, add a child row, search for Made Subrata, and Quick Add
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		await fireEvent.click(screen.getByRole('button', { name: /Add Child/i }));

		const childSearchInput =
			screen.getByPlaceholderText<HTMLInputElement>(/Search by name or alias/i);
		await fireEvent.input(childSearchInput, { target: { value: 'Made Subrata' } });

		await waitFor(() => {
			expect(screen.getByRole('button', { name: /Add Person/i })).toBeInTheDocument();
		});

		await fireEvent.click(screen.getByRole('button', { name: /Add Person/i }));
		await fireEvent.change(screen.getByLabelText(/^Sex/i, { selector: '#detail-quick-add-sex' }), {
			target: { value: 'M' }
		});
		await fireEvent.click(screen.getByRole('button', { name: /Create & Select/i }));

		await waitFor(() => {
			expect(createPerson).toHaveBeenCalledTimes(1);
			expect(screen.getByText('Made Subrata')).toBeInTheDocument();
		});

		// Clearing the newly quick-added child selection should show an empty search input (no stale query)
		const clearButtons = screen.getAllByRole('button', { name: /Clear selection/i });
		await fireEvent.click(clearButtons[clearButtons.length - 1]);
		const clearedInput = screen.getByPlaceholderText<HTMLInputElement>(/Search by name or alias/i);
		expect(clearedInput.value).toBe('');

		// Type again without picking, then transition to Made Subrata's page (simulating route navigation)
		await fireEvent.input(clearedInput, { target: { value: 'Made Subrata' } });

		const madeState = new PersonDetailState({
			person: {
				...basePerson,
				id: 101,
				fullName: 'Made Subrata'
			},
			parents: [
				{
					relationshipId: 702,
					person: { id: 100, fullName: 'Ketut Manda', dateOfBirth: null, sex: 'M', alias: null }
				}
			],
			children: [],
			partnerships: [],
			api: createMockApi()
		});

		await rerender({ state: madeState, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		await fireEvent.click(screen.getByRole('button', { name: /Add Child/i }));

		const madeChildInput =
			screen.getByPlaceholderText<HTMLInputElement>(/Search by name or alias/i);
		expect(madeChildInput.value).toBe('');
		expect(madeState.childRows[0]?.rowId).toMatch(/^101-child-/);
	});

	it('reverts FlexibleDateInput mode back to exact date when cancelling edit', async () => {
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

		// Switch Date of Birth from Exact Date ('1970-05-01') to Year Only ('1970')
		const dobGroup = screen.getByRole('group', { name: /Date of Birth/i });
		const yearOnlyBtn = dobGroup.querySelectorAll('button')[1];
		await fireEvent.click(yearOnlyBtn);

		expect(
			screen.getByLabelText<HTMLInputElement>(/Date of Birth/i, { selector: 'input' }).value
		).toBe('1970');
		expect(yearOnlyBtn).toHaveAttribute('aria-pressed', 'true');

		// Cancel edit -> returns to clean read-only mode showing '01/05/1970' without mode toggle buttons
		await fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));

		expect(
			screen.getByLabelText<HTMLInputElement>(/Date of Birth/i, { selector: 'input' }).value
		).toBe('01/05/1970');
		expect(screen.queryByRole('group', { name: /Date of Birth/i })).not.toBeInTheDocument();

		// Re-entering edit mode confirms mode reverted back to Exact Date
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		const reopenedGroup = screen.getByRole('group', { name: /Date of Birth/i });
		expect(reopenedGroup.querySelectorAll('button')[1]).toHaveAttribute('aria-pressed', 'false');
	});

	it('renders approximate year cleanly as About YYYY in read-only mode and toggles checkbox in edit mode', async () => {
		const state = new PersonDetailState({
			person: { ...basePerson, dateOfBirth: '1990~' },
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});
		render(PersonDetailTestHost, { state });

		// Read-only mode: clean "About 1990" without mode toggle or checkbox
		expect(
			screen.getByLabelText<HTMLInputElement>(/Date of Birth/i, { selector: 'input' }).value
		).toBe('About 1990');
		expect(screen.queryByRole('checkbox', { name: /Approximate year/i })).not.toBeInTheDocument();

		// Enter edit mode: Year Only is active, digits are '1990', Approximate checkbox is checked
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		expect(
			screen.getByLabelText<HTMLInputElement>(/Date of Birth/i, { selector: 'input' }).value
		).toBe('1990');
		const approxCheckbox = screen.getByRole<HTMLInputElement>('checkbox', {
			name: /Approximate year/i
		});
		expect(approxCheckbox.checked).toBe(true);

		// Uncheck approximate -> state.dateOfBirth becomes '1990'
		await fireEvent.click(approxCheckbox);
		expect(state.dateOfBirth).toBe('1990');

		// Re-check approximate -> state.dateOfBirth becomes '1990~'
		await fireEvent.click(approxCheckbox);
		expect(state.dateOfBirth).toBe('1990~');
	});

	it('hides Add All when only competing multi-spouse parent suggestions exist and dismisses the other spouse when one is added', async () => {
		const createParentChild = vi
			.fn<PeopleBffClient['createParentChild']>()
			.mockResolvedValue({ id: 901, parentId: 30, childId: 20 });

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			canEditRelationships: true,
			hasActiveFamily: true,
			suggestions: [
				{
					id: 'parent-child:30:20',
					kind: 'ADD_PARENT',
					scope: 'INDIRECT',
					sourcePerson: { id: 30, fullName: 'Wife One', dateOfBirth: null, sex: 'F', alias: null },
					targetPerson: { id: 20, fullName: 'Anak Budi', dateOfBirth: null, sex: 'M', alias: null },
					reasonKind: 'CHILD_MISSING_PARTNER_PARENT',
					reasonContextNames: ['Budi Santoso'],
					reasonPartnerStatus: 'SPOUSE'
				},
				{
					id: 'parent-child:31:20',
					kind: 'ADD_PARENT',
					scope: 'INDIRECT',
					sourcePerson: { id: 31, fullName: 'Wife Two', dateOfBirth: null, sex: 'F', alias: null },
					targetPerson: { id: 20, fullName: 'Anak Budi', dateOfBirth: null, sex: 'M', alias: null },
					reasonKind: 'CHILD_MISSING_PARTNER_PARENT',
					reasonContextNames: ['Budi Santoso'],
					reasonPartnerStatus: 'SPOUSE'
				}
			],
			api: createMockApi({ createParentChild })
		});

		render(PersonDetailTestHost, { state });

		// Add All must NOT be rendered because both suggestions compete for the same child (id: 20)
		expect(screen.queryByRole('button', { name: /Add All/i })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Dismiss All/i })).toBeInTheDocument();

		// Accepting Wife One should add her and immediately dismiss Wife Two's competing suggestion
		const addButtons = screen.getAllByRole('button', { name: /^Add$/i });
		expect(addButtons).toHaveLength(2);
		await fireEvent.click(addButtons[0]);

		await waitFor(() => {
			expect(createParentChild).toHaveBeenCalledTimes(1);
			expect(createParentChild).toHaveBeenCalledWith({ parentId: 30, childId: 20 });
			expect(state.suggestions).toHaveLength(0);
		});
	});

	it('triggers Print PDF action with pending state and shows an alert on failure', async () => {
		let rejectPrint!: (err: Error) => void;
		const onPrint = vi.fn(
			() =>
				new Promise<void>((_resolve, reject) => {
					rejectPrint = reject;
				})
		);

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			hasActiveFamily: true,
			api: createMockApi()
		});

		render(PersonDetailTestHost, { state, onPrint });

		const printBtn = screen.getByRole('button', { name: /Print PDF/i });
		await fireEvent.click(printBtn);

		expect(onPrint).toHaveBeenCalledTimes(1);
		expect(screen.getByRole('button', { name: /Generating PDF/i })).toBeDisabled();

		rejectPrint(new Error('backend error'));

		await waitFor(() => {
			expect(
				screen.getByText(/Unable to generate the PDF printout right now/i)
			).toBeInTheDocument();
		});
		expect(screen.getByRole('button', { name: /Print PDF/i })).toBeEnabled();
	});

	it('renders Partnerships section before Children section', () => {
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: [
				{
					relationshipId: 801,
					person: { id: 60, fullName: 'Anak Satu', dateOfBirth: '2000', sex: 'M', alias: null }
				}
			],
			partnerships: basePartnerships,
			api: createMockApi()
		});

		render(PersonDetailTestHost, { state });

		const partnershipsHeading = screen.getByRole('heading', { name: /Partnerships/i });
		const childrenHeading = screen.getByRole('heading', { name: /Children/i });
		const position = partnershipsHeading.compareDocumentPosition(childrenHeading);
		expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('renders 3 sibling badge types in English and Indonesian and groups half-siblings by partner', () => {
		const father = {
			id: 10,
			fullName: 'Ayah Santoso',
			dateOfBirth: '1945',
			sex: 'M' as const,
			alias: null
		};
		const mother = {
			id: 11,
			fullName: 'Ibu Santoso',
			dateOfBirth: '1948',
			sex: 'F' as const,
			alias: null
		};
		const stepMother = {
			id: 12,
			fullName: 'Ibu Kedua',
			dateOfBirth: '1950',
			sex: 'F' as const,
			alias: null
		};
		const stepFather = {
			id: 13,
			fullName: 'Ayah Kedua',
			dateOfBirth: '1946',
			sex: 'M' as const,
			alias: null
		};

		const siblings: ProjectedPersonSibling[] = [
			{
				person: { id: 51, fullName: 'Ani Santoso', dateOfBirth: '1973', sex: 'F', alias: null },
				sharedParentIds: [10, 11],
				isHalfSibling: false,
				siblingType: 'FULL'
			},
			{
				person: { id: 52, fullName: 'Doni Santoso', dateOfBirth: '1978', sex: 'M', alias: null },
				sharedParentIds: [10],
				isHalfSibling: true,
				siblingType: 'PATERNAL_HALF',
				sharedParent: father,
				otherParent: stepMother
			},
			{
				person: { id: 53, fullName: 'Eka Santoso', dateOfBirth: '1980', sex: 'F', alias: null },
				sharedParentIds: [11],
				isHalfSibling: true,
				siblingType: 'MATERNAL_HALF',
				sharedParent: mother,
				otherParent: stepFather
			},
			{
				person: { id: 54, fullName: 'Fajar Santoso', dateOfBirth: '1982', sex: 'M', alias: null },
				sharedParentIds: [10],
				isHalfSibling: true,
				siblingType: 'PATERNAL_HALF',
				sharedParent: father,
				otherParent: null
			}
		];

		const state = new PersonDetailState({
			person: basePerson,
			parents: [
				{ relationshipId: 701, person: father },
				{ relationshipId: 702, person: mother }
			],
			children: [],
			partnerships: [],
			siblings,
			api: createMockApi()
		});

		render(PersonDetailTestHost, { state, locale: 'en' });

		// English badges
		expect(screen.getByText('Sibling')).toBeInTheDocument();
		expect(screen.getAllByText('Paternal Half Sibling')).toHaveLength(2);
		expect(screen.getByText('Maternal Half Sibling')).toBeInTheDocument();

		// Partner group headers rendered with explicit Parents: prefix and distinct group containers
		expect(screen.getAllByText('Parents:')).toHaveLength(4);
		expect(screen.getByRole('button', { name: 'Ibu Kedua' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Ayah Kedua' })).toBeInTheDocument();
		expect(screen.getByText('Other parent unknown')).toBeInTheDocument();

		cleanup();

		// Indonesian locale: "Saudara" heading and Indonesian badges
		render(PersonDetailTestHost, { state, locale: 'id' });
		expect(screen.getByRole('heading', { name: 'Saudara' })).toBeInTheDocument();
		expect(screen.getByText('Saudara kandung')).toBeInTheDocument();
		expect(screen.getAllByText('Saudara seayah')).toHaveLength(2);
		expect(screen.getByText('Saudara seibu')).toBeInTheDocument();
		expect(screen.getByText('Orang tua lainnya tidak diketahui')).toBeInTheDocument();
	});

	it('groups children by spouse when a person has multiple spouses and places new edit rows in an unsaved group', async () => {
		const spouse1 = {
			id: 30,
			fullName: 'Siti Rahayu',
			dateOfBirth: '1972',
			sex: 'F' as const,
			alias: null
		};
		const spouse2 = {
			id: 31,
			fullName: 'Dewi Lestari',
			dateOfBirth: '1975',
			sex: 'F' as const,
			alias: null
		};

		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			partnerships: [
				{
					relationshipId: 901,
					person: spouse1,
					status: 'EX_SPOUSE',
					startDate: '1995',
					endDate: '2005'
				},
				{
					relationshipId: 902,
					person: spouse2,
					status: 'SPOUSE',
					startDate: '2008',
					endDate: ''
				}
			],
			children: [
				{
					relationshipId: 801,
					person: { id: 60, fullName: 'Anak Pertama', dateOfBirth: '1998', sex: 'M', alias: null },
					otherParent: spouse1
				},
				{
					relationshipId: 802,
					person: { id: 61, fullName: 'Anak Kedua', dateOfBirth: '2010', sex: 'F', alias: null },
					otherParent: spouse2
				},
				{
					relationshipId: 803,
					person: { id: 62, fullName: 'Anak Ketiga', dateOfBirth: '2012', sex: 'M', alias: null },
					otherParent: null
				}
			],
			api: createMockApi()
		});

		render(PersonDetailTestHost, { state });

		expect(state.shouldGroupChildrenBySpouse).toBe(true);
		expect(state.childGroups.map((g) => g.key)).toEqual(['partner:30', 'partner:31', 'unknown']);
		expect(screen.getAllByText('With')).toHaveLength(2);
		expect(screen.getByText('Other parent unknown')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Anak Pertama' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Anak Kedua' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Anak Ketiga' })).toBeInTheDocument();

		// Enter edit mode and add a new child row -> placed in "New children (unsaved)" group
		await fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
		await fireEvent.click(screen.getByRole('button', { name: /Add Child Row/i }));

		expect(screen.getByText('New children (unsaved)')).toBeInTheDocument();
		expect(state.childGroups.map((g) => g.key)).toEqual([
			'partner:30',
			'partner:31',
			'unknown',
			'unsaved'
		]);
	});

	it('renders Back to Search, View Family Tree, Print PDF, and Edit in consistent header order', async () => {
		const onOpenTree = vi.fn();
		const onPrint = vi.fn();
		const state = new PersonDetailState({
			person: basePerson,
			parents: baseParents,
			children: baseChildren,
			partnerships: basePartnerships,
			api: createMockApi()
		});

		render(PersonDetailTestHost, { state, onOpenTree, onPrint });

		const backLink = screen.getByRole('link', { name: /Back to Search/i });
		expect(backLink).toHaveAttribute('href', '/people/search');

		const viewTreeButton = screen.getByRole('button', { name: /View Family Tree/i });
		const printButton = screen.getByRole('button', { name: /Print PDF/i });
		const editButton = screen.getByRole('button', { name: /^Edit$/i });

		// Verify consistent left-to-right DOM order
		expect(
			backLink.compareDocumentPosition(viewTreeButton) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			viewTreeButton.compareDocumentPosition(printButton) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			printButton.compareDocumentPosition(editButton) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		await fireEvent.click(viewTreeButton);
		expect(onOpenTree).toHaveBeenCalledTimes(1);
	});
});
