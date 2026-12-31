import { describe, expect, it } from 'vitest';
import type { ProjectedUser } from '../+page.server.js';
import { createDefaultModuleAccess } from '../user-access.js';
import { UsersState } from '../users-state.svelte.js';

function makeUser(overrides: Partial<ProjectedUser> = {}): ProjectedUser {
	return {
		id: 10,
		username: 'siti.rahma',
		fullName: 'Siti Rahma',
		email: 'siti@example.com',
		globalAdmin: false,
		role: 'USER',
		enabled: true,
		locked: false,
		mustChangePassword: false,
		familyId: 1,
		personToken: 'person-token-10',
		personName: 'Siti Rahma',
		controllerAccess: createDefaultModuleAccess(),
		membershipCount: 1,
		canManage: true,
		updatedAt: '2026-12-31T00:00:00Z',
		...overrides
	};
}

describe('UsersState', () => {
	it('enables Add for USER without requiring a separate Full Name input once linked person is selected', () => {
		const state = new UsersState({
			isGlobalAdminContext: () => false,
			hasActiveFamily: () => true
		});
		state.openAddModal();

		expect(state.requiresFullNameInput).toBe(false);
		expect(state.canSubmitAdd).toBe(false);

		state.formUsername = 'budi.santoso';
		expect(state.canSubmitAdd).toBe(false); // missing linked person

		state.selectPerson({ id: 'opaque-token-1', fullName: 'Budi Santoso' });
		expect(state.canSubmitAdd).toBe(true);
		expect(state.isFormSubmitDisabled).toBe(false);
	});

	it('allows Global Admin in Global Administration to add ADMIN or family-scoped USER', () => {
		const state = new UsersState({
			isGlobalAdminContext: () => true,
			hasActiveFamily: () => false
		});
		state.openAddModal();

		expect(state.formRole).toBe('ADMIN');
		expect(state.requiresLinkedPerson).toBe(false);
		expect(state.requiresFullNameInput).toBe(true);

		state.formUsername = 'admin.backup';
		state.formFullName = 'Backup Admin';
		expect(state.canSubmitAdd).toBe(true);

		// Switching role to USER requires selecting a family and a person, not Full Name
		state.formRole = 'USER';
		expect(state.requiresFamilyPicker).toBe(true);
		expect(state.requiresLinkedPerson).toBe(true);
		expect(state.requiresFullNameInput).toBe(false);
		expect(state.canSubmitAdd).toBe(false);

		state.setFormFamilyId(3);
		state.selectPerson({ id: 'opaque-token-3', fullName: 'Rina Wijaya' });
		expect(state.canSubmitAdd).toBe(true);
	});

	it('enables Update only after a field or module access value changes', () => {
		const state = new UsersState({
			isGlobalAdminContext: () => true,
			hasActiveFamily: () => true
		});
		state.openEditModal(makeUser());

		expect(state.requiresFullNameInput).toBe(true);
		expect(state.isEditDirty).toBe(false);
		expect(state.canSubmitEdit).toBe(false);
		expect(state.isFormSubmitDisabled).toBe(true);

		state.setModuleAccess('PHOTO', 'READ');
		expect(state.isEditDirty).toBe(true);
		expect(state.canSubmitEdit).toBe(true);
		expect(state.isFormSubmitDisabled).toBe(false);

		state.setModuleAccess('PHOTO', 'NONE');
		expect(state.isEditDirty).toBe(false);
		expect(state.isFormSubmitDisabled).toBe(true);
	});
});
