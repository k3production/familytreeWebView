import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectedPersonSummary } from '#lib/types/people.js';
import { AddMemberState, type PhotoMetadataReader } from '../add-member-state.svelte.js';
import { BffClientError, type PeopleBffClient } from '../people-api.js';
import AddMemberTestHost from './AddMemberTestHost.svelte';

function createMockApi(overrides: Partial<PeopleBffClient> = {}): PeopleBffClient {
	return {
		searchPersons: vi.fn<PeopleBffClient['searchPersons']>().mockResolvedValue([]),
		createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
			id: 100,
			fullName: 'Created Person',
			dateOfBirth: null,
			sex: null,
			alias: null
		}),
		deletePerson: vi.fn<PeopleBffClient['deletePerson']>().mockResolvedValue(undefined),
		uploadPersonPhoto: vi.fn<PeopleBffClient['uploadPersonPhoto']>().mockResolvedValue({ id: 500 }),
		deletePersonPhoto: vi.fn<PeopleBffClient['deletePersonPhoto']>().mockResolvedValue(undefined),
		createParentChild: vi.fn<PeopleBffClient['createParentChild']>().mockImplementation((req) =>
			Promise.resolve({
				id: req.parentId * 10 + req.childId,
				parentId: req.parentId,
				childId: req.childId
			})
		),
		deleteParentChild: vi.fn<PeopleBffClient['deleteParentChild']>().mockResolvedValue(undefined),
		createPartnership: vi.fn<PeopleBffClient['createPartnership']>().mockResolvedValue({
			id: 900,
			personAId: 100,
			personBId: 30,
			status: 'SPOUSE',
			startDate: null,
			endDate: null
		}),
		deletePartnership: vi.fn<PeopleBffClient['deletePartnership']>().mockResolvedValue(undefined),
		...overrides
	};
}

const validPhotoReader: PhotoMetadataReader = () =>
	Promise.resolve({
		dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
		width: 600,
		height: 600
	});

const fixedNow = () => new Date(2026, 11, 29);

afterEach(() => {
	cleanup();
});

describe('AddMemberView component flows', () => {
	it('happy path: creates person + photo + parent + child + partnership in order and resets form', async () => {
		const callOrder: string[] = [];
		const parentPerson: ProjectedPersonSummary = {
			id: 10,
			fullName: 'Ayah Santoso',
			dateOfBirth: '1950',
			sex: 'M',
			alias: 'Pak Ayah'
		};
		const childPerson: ProjectedPersonSummary = {
			id: 20,
			fullName: 'Anak Santoso',
			dateOfBirth: '2010-05-01',
			sex: 'F',
			alias: null
		};
		const spousePerson: ProjectedPersonSummary = {
			id: 30,
			fullName: 'Siti Rahayu',
			dateOfBirth: '1982-08-17',
			sex: 'F',
			alias: 'Bu Siti'
		};

		const api = createMockApi({
			searchPersons: vi.fn<PeopleBffClient['searchPersons']>().mockImplementation((q) => {
				if (q.fullName?.includes('Ayah')) return Promise.resolve([parentPerson]);
				if (q.fullName?.includes('Anak')) return Promise.resolve([childPerson]);
				if (q.fullName?.includes('Siti')) return Promise.resolve([spousePerson]);
				return Promise.resolve([]);
			}),
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockImplementation((req) => {
				callOrder.push(`createPerson:${req.fullName}`);
				return Promise.resolve({
					id: 100,
					fullName: req.fullName,
					dateOfBirth: req.dateOfBirth ?? null,
					sex: req.sex ?? null,
					alias: req.alias ?? null
				});
			}),
			uploadPersonPhoto: vi.fn<PeopleBffClient['uploadPersonPhoto']>().mockImplementation((id) => {
				callOrder.push(`uploadPhoto:${id}`);
				return Promise.resolve({ id: 501 });
			}),
			createParentChild: vi.fn<PeopleBffClient['createParentChild']>().mockImplementation((req) => {
				callOrder.push(`parentChild:${req.parentId}->${req.childId}`);
				return Promise.resolve({ id: req.parentId * 100 + req.childId, ...req });
			}),
			createPartnership: vi.fn<PeopleBffClient['createPartnership']>().mockImplementation((req) => {
				callOrder.push(`partnership:${req.personAId}-${req.personBId}:${req.status}`);
				return Promise.resolve({
					id: 901,
					...req,
					startDate: req.startDate ?? null,
					endDate: req.endDate ?? null
				});
			})
		});

		const state = new AddMemberState({
			api,
			readPhotoMetadata: validPhotoReader,
			nowProvider: fixedNow
		});
		render(AddMemberTestHost, { state, debounceMs: 0 });

		// Fill main person form
		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Budi Santoso' }
		});
		await fireEvent.change(screen.getByLabelText(/^Sex$/i), { target: { value: 'M' } });
		await fireEvent.input(screen.getByLabelText(/Alias/i), { target: { value: 'Pak Budi' } });

		// Select valid photo
		const file = new File([new Uint8Array(1024)], 'budi.jpg', { type: 'image/jpeg' });
		await state.selectPhoto(file);
		await waitFor(() =>
			expect(screen.getByAltText(/Selected family member photo preview/i)).toBeInTheDocument()
		);

		// Search & select parent in row 0
		const parentInput = document.getElementById('parent-search-0') as HTMLInputElement;
		await fireEvent.input(parentInput, { target: { value: 'Ayah' } });
		await fireEvent.click(await screen.findByText('Ayah Santoso'));

		// Search & select child in row 0
		const childInput = document.getElementById('child-search-0') as HTMLInputElement;
		await fireEvent.input(childInput, { target: { value: 'Anak' } });
		await fireEvent.click(await screen.findByText('Anak Santoso'));

		// Search & select partner in row 0
		const partnerInput = document.getElementById('partnership-search-0') as HTMLInputElement;
		await fireEvent.input(partnerInput, { target: { value: 'Siti' } });
		await fireEvent.click(await screen.findByText('Siti Rahayu'));

		// Submit form
		const saveBtn = screen.getByRole('button', { name: /^Add$/i });
		await fireEvent.click(saveBtn);

		await waitFor(() => {
			expect(screen.getByText(/Family member added successfully:/i)).toBeInTheDocument();
			expect(screen.getByText('Budi Santoso')).toBeInTheDocument();
		});

		expect(callOrder).toEqual([
			'createPerson:Budi Santoso',
			'uploadPhoto:100',
			'parentChild:10->100',
			'parentChild:100->20',
			'partnership:100-30:SPOUSE'
		]);

		// Form reset after success
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i).value).toBe('');
	});

	it('existing-person search: searches fullName first, falls back to alias when empty, and excludes already-selected IDs', async () => {
		const aliasMatch: ProjectedPersonSummary = {
			id: 42,
			fullName: 'Raden Mas Suryo',
			dateOfBirth: '1948',
			sex: 'M',
			alias: 'Eyang Kakung'
		};

		const searchPersons = vi.fn<PeopleBffClient['searchPersons']>().mockImplementation((q) => {
			if (q.fullName) return Promise.resolve([]);
			if (q.alias === 'Eyang') return Promise.resolve([aliasMatch]);
			return Promise.resolve([]);
		});

		const api = createMockApi({ searchPersons });
		const state = new AddMemberState({ api, nowProvider: fixedNow });
		render(AddMemberTestHost, { state, debounceMs: 0 });

		const parentInput0 = document.getElementById('parent-search-0') as HTMLInputElement;
		await fireEvent.input(parentInput0, { target: { value: 'Eyang' } });

		const resultButton = await screen.findByText('Raden Mas Suryo');
		expect(screen.getByText('"Eyang Kakung" · 1948 · M')).toBeInTheDocument();
		expect(searchPersons).toHaveBeenNthCalledWith(1, { fullName: 'Eyang' }, 10);
		expect(searchPersons).toHaveBeenNthCalledWith(2, { alias: 'Eyang' }, 10);

		await fireEvent.click(resultButton);

		// Now search same alias in parent row 1: ID 42 must be excluded!
		const parentInput1 = document.getElementById('parent-search-1') as HTMLInputElement;
		await fireEvent.input(parentInput1, { target: { value: 'Eyang' } });

		await waitFor(() => {
			expect(screen.getByText(/No matching person found/i)).toBeInTheDocument();
		});
	});

	it('quick-add modal creates person immediately, selects into originating row, and preserves main form state', async () => {
		const api = createMockApi({
			searchPersons: vi.fn<PeopleBffClient['searchPersons']>().mockResolvedValue([]),
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
				id: 301,
				fullName: 'Ibu Baru',
				dateOfBirth: '1955',
				sex: 'F',
				alias: null
			})
		});

		const state = new AddMemberState({ api, nowProvider: fixedNow });
		render(AddMemberTestHost, { state, debounceMs: 0 });

		// Populate main form fields first
		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Main Person' }
		});
		await fireEvent.input(screen.getByLabelText(/Place of Birth/i), {
			target: { value: 'Bandung' }
		});
		await fireEvent.input(screen.getByLabelText(/Alias/i), { target: { value: 'Mainy' } });

		// Search in parent row 0 -> no results -> click Add person
		const parentInput0 = document.getElementById('parent-search-0') as HTMLInputElement;
		await fireEvent.input(parentInput0, { target: { value: 'Ibu Baru' } });
		await fireEvent.click(await screen.findByRole('button', { name: /Add person/i }));

		// Fill Quick Add modal
		const dialog = screen.getByRole('dialog');
		const modalSex = within(dialog).getByLabelText(/Sex/i);
		await fireEvent.change(modalSex, { target: { value: 'F' } });
		await fireEvent.click(within(dialog).getByRole('button', { name: /Create & Select/i }));

		await waitFor(() => {
			expect(screen.getByText('Ibu Baru')).toBeInTheDocument();
			expect(screen.getByText('Newly added')).toBeInTheDocument();
		});

		// Main form state MUST NOT be lost or reset
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i).value).toBe('Main Person');
		expect(screen.getByLabelText<HTMLInputElement>(/Place of Birth/i).value).toBe('Bandung');
		expect(screen.getByLabelText<HTMLInputElement>(/Alias/i).value).toBe('Mainy');
		expect(state.quickAddedPersons).toEqual([{ id: 301, fullName: 'Ibu Baru' }]);
	});

	it('duplicate-name warning is non-blocking and allows save to continue', async () => {
		const api = createMockApi({
			searchPersons: vi
				.fn<PeopleBffClient['searchPersons']>()
				.mockResolvedValue([
					{ id: 7, fullName: 'Budi Santoso', dateOfBirth: '1970', sex: 'M', alias: null }
				]),
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
				id: 101,
				fullName: 'Budi Santoso',
				dateOfBirth: null,
				sex: null,
				alias: null
			})
		});

		const state = new AddMemberState({ api, nowProvider: fixedNow });
		render(AddMemberTestHost, { state, debounceMs: 0 });

		const nameInput = screen.getByLabelText(/Full Name/i);
		await fireEvent.input(nameInput, { target: { value: 'Budi Santoso' } });
		await fireEvent.blur(nameInput);

		await waitFor(() => {
			expect(screen.getByText(/Possible duplicate name found/i)).toBeInTheDocument();
		});

		// Save is still allowed
		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
		await waitFor(() => {
			expect(api.createPerson).toHaveBeenCalledTimes(1);
			expect(screen.getByText(/Family member added successfully:/i)).toBeInTheDocument();
		});
	});

	it('prevents duplicate/conflicting relationships and invalid dates before any API call', async () => {
		const api = createMockApi();
		const state = new AddMemberState({ api, nowProvider: fixedNow });
		render(AddMemberTestHost, { state, debounceMs: 0 });

		const samePerson: ProjectedPersonSummary = {
			id: 55,
			fullName: 'Shared Person',
			dateOfBirth: '1980',
			sex: 'M',
			alias: null
		};

		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Test Member' }
		});
		state.dateOfBirth = '2000-05-10';
		state.dateOfDeath = '1999-01-01'; // death < birth

		// Select same person as both parent and child
		state.selectPersonForRow('parent', state.parentRows[0].rowId, samePerson);
		state.selectPersonForRow('child', state.childRows[0].rowId, samePerson);

		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));

		await waitFor(() => {
			expect(
				screen.getByText(/Date of Death cannot be earlier than Date of Birth/i)
			).toBeInTheDocument();
			expect(screen.getByText(/cannot be both a parent and a child/i)).toBeInTheDocument();
		});

		expect(api.createPerson).not.toHaveBeenCalled();
	});

	it('partial-failure retry skips already-created main person and retries only pending steps', async () => {
		let photoAttempt = 0;
		const api = createMockApi({
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
				id: 99,
				fullName: 'Retry Person',
				dateOfBirth: null,
				sex: null,
				alias: null
			}),
			uploadPersonPhoto: vi.fn<PeopleBffClient['uploadPersonPhoto']>().mockImplementation(() => {
				photoAttempt += 1;
				if (photoAttempt === 1) {
					return Promise.reject(
						new BffClientError(500, 'SERVER_ERROR', 'Temporary upload failure')
					);
				}
				return Promise.resolve({ id: 505 });
			})
		});

		const state = new AddMemberState({
			api,
			readPhotoMetadata: validPhotoReader,
			nowProvider: fixedNow
		});
		render(AddMemberTestHost, { state, debounceMs: 0 });

		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Retry Person' }
		});
		await state.selectPhoto(new File([new Uint8Array(512)], 'ok.png', { type: 'image/png' }));

		// First attempt: person succeeds (99), photo fails (500)
		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));

		await waitFor(() => {
			expect(screen.getByText(/Some steps could not be completed/i)).toBeInTheDocument();
		});
		expect(api.createPerson).toHaveBeenCalledTimes(1);
		expect(state.createdMainPersonId).toBe(99);
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i).value).toBe('Retry Person');

		// Retry pending steps: MUST NOT recreate person
		const retryButtons = screen.getAllByRole('button', { name: /Retry Pending Steps/i });
		await fireEvent.click(retryButtons[0]);

		await waitFor(() => {
			expect(screen.getByText(/Family member added successfully:/i)).toBeInTheDocument();
		});
		expect(api.createPerson).toHaveBeenCalledTimes(1);
		expect(api.uploadPersonPhoto).toHaveBeenCalledTimes(2);
	});

	it('discard-created flow deletes in reverse-safe order, skips pre-existing persons, reports delete failures, and keeps form state', async () => {
		const deleteOrder: string[] = [];
		const api = createMockApi({
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockResolvedValue({
				id: 99,
				fullName: 'Main To Discard',
				dateOfBirth: null,
				sex: null,
				alias: null
			}),
			uploadPersonPhoto: vi
				.fn<PeopleBffClient['uploadPersonPhoto']>()
				.mockResolvedValue({ id: 501 }),
			createParentChild: vi.fn<PeopleBffClient['createParentChild']>().mockImplementation((req) => {
				if (req.parentId === 10) {
					return Promise.resolve({ id: 701, parentId: 10, childId: 99 });
				}
				return Promise.reject(new BffClientError(409, 'CONFLICT', 'Duplicate relationship'));
			}),
			deleteParentChild: vi.fn<PeopleBffClient['deleteParentChild']>().mockImplementation((id) => {
				deleteOrder.push(`deleteParentChild:${id}`);
				return Promise.resolve();
			}),
			deletePersonPhoto: vi
				.fn<PeopleBffClient['deletePersonPhoto']>()
				.mockImplementation((pid, phid) => {
					deleteOrder.push(`deletePhoto:${pid}/${phid}`);
					return Promise.resolve();
				}),
			deletePerson: vi.fn<PeopleBffClient['deletePerson']>().mockImplementation((id) => {
				deleteOrder.push(`deletePerson:${id}`);
				if (id === 301) {
					return Promise.reject(
						new BffClientError(500, 'SERVER_ERROR', 'Cannot delete quick-added')
					);
				}
				return Promise.resolve();
			})
		});

		const state = new AddMemberState({
			api,
			readPhotoMetadata: validPhotoReader,
			nowProvider: fixedNow
		});
		render(AddMemberTestHost, { state, debounceMs: 0 });

		// Existing parent (id 10) + quick-added child (id 301)
		state.quickAddedPersons = [{ id: 301, fullName: 'Quick Child' }];
		state.selectPersonForRow('parent', state.parentRows[0].rowId, {
			id: 10,
			fullName: 'Existing Parent',
			dateOfBirth: null,
			sex: 'M',
			alias: null
		});
		state.selectPersonForRow('child', state.childRows[0].rowId, {
			id: 301,
			fullName: 'Quick Child',
			dateOfBirth: null,
			sex: 'F',
			alias: null
		});

		await fireEvent.input(screen.getByLabelText(/Full Name/i), {
			target: { value: 'Main To Discard' }
		});
		await state.selectPhoto(new File([new Uint8Array(512)], 'p.png', { type: 'image/png' }));

		await fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
		await waitFor(() => {
			expect(screen.getByText(/Some steps could not be completed/i)).toBeInTheDocument();
		});

		// Open discard confirmation modal and confirm
		await fireEvent.click(screen.getByRole('button', { name: /Discard Created Records/i }));
		const alertDialog = screen.getByRole('alertdialog');
		await fireEvent.click(within(alertDialog).getByRole('button', { name: /Discard Records/i }));

		await waitFor(() => {
			expect(screen.getByText(/Some records could not be deleted:/i)).toBeInTheDocument();
		});

		// Reverse-safe order: relationship -> photo -> main person -> quick-added person (and NEVER existing parent 10)
		expect(deleteOrder).toEqual([
			'deleteParentChild:701',
			'deletePhoto:99/501',
			'deletePerson:99',
			'deletePerson:301'
		]);

		// Main form state is preserved
		expect(screen.getByLabelText<HTMLInputElement>(/Full Name/i).value).toBe('Main To Discard');
	});

	it('cancel-cleanup prompts and deletes quick-added persons on confirm', async () => {
		const onNavigateAway = vi.fn();
		const api = createMockApi();
		const state = new AddMemberState({ api, onNavigateAway, nowProvider: fixedNow });
		state.quickAddedPersons = [{ id: 301, fullName: 'Quick Parent' }];
		render(AddMemberTestHost, { state, debounceMs: 0 });

		await fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
		const dialog = screen.getByRole('alertdialog');
		expect(within(dialog).getByText(/Clean Up Quick-Added Persons/i)).toBeInTheDocument();

		await fireEvent.click(within(dialog).getByRole('button', { name: /Delete Created & Cancel/i }));

		await waitFor(() => {
			expect(api.deletePerson).toHaveBeenCalledWith(301);
			expect(onNavigateAway).toHaveBeenCalledTimes(1);
		});
	});

	it('double-submit guard ignores concurrent save clicks while saving is in flight', async () => {
		let resolveCreate!: (value: ProjectedPersonSummary) => void;
		const createPromise = new Promise<ProjectedPersonSummary>((resolve) => {
			resolveCreate = resolve;
		});

		const api = createMockApi({
			createPerson: vi.fn<PeopleBffClient['createPerson']>().mockReturnValue(createPromise)
		});

		const state = new AddMemberState({ api, nowProvider: fixedNow });
		render(AddMemberTestHost, { state, debounceMs: 0 });

		await fireEvent.input(screen.getByLabelText(/Full Name/i), { target: { value: 'Guard Test' } });

		// Trigger save twice concurrently
		const first = state.save();
		const second = state.save();

		expect(api.createPerson).toHaveBeenCalledTimes(1);

		resolveCreate({ id: 77, fullName: 'Guard Test', dateOfBirth: null, sex: null, alias: null });
		await Promise.all([first, second]);

		expect(api.createPerson).toHaveBeenCalledTimes(1);
	});
});
