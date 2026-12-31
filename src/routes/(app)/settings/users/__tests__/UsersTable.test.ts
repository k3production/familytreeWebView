import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { ProjectedUser } from '../+page.server.js';
import { createDefaultModuleAccess } from '../user-access.js';
import UsersTableTestHost from './UsersTableTestHost.svelte';

afterEach(() => {
	cleanup();
});

function buildUsers(): ProjectedUser[] {
	return [
		{
			id: 1,
			username: 'budi.user',
			fullName: 'Budi Santoso',
			email: '',
			globalAdmin: false,
			role: 'USER',
			enabled: true,
			locked: true,
			mustChangePassword: true,
			familyId: 1,
			personToken: 'tok-1',
			personName: 'Budi Santoso',
			controllerAccess: createDefaultModuleAccess(),
			membershipCount: 1,
			canManage: true,
			updatedAt: '2026-12-31T00:00:00Z'
		},
		{
			id: 2,
			username: 'global.admin',
			fullName: 'System Admin',
			email: '',
			globalAdmin: true,
			role: 'ADMIN',
			enabled: true,
			locked: false,
			mustChangePassword: false,
			familyId: null,
			personToken: null,
			personName: null,
			controllerAccess: createDefaultModuleAccess(),
			membershipCount: 0,
			canManage: false,
			updatedAt: '2026-12-31T00:00:00Z'
		}
	];
}

describe('UsersTable', () => {
	it('hides Delete for FAMILY_ADMIN and shows read-only label for unmanageable accounts', () => {
		render(UsersTableTestHost, {
			users: buildUsers(),
			isGlobalAdmin: false
		});

		expect(screen.queryByRole('button', { name: /^Delete$/i })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: /^Edit$/i })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /^Disable$/i })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /^Unlock$/i })).toBeInTheDocument();
		expect(screen.getByText('Managed globally')).toBeInTheDocument();
	});

	it('shows Delete button for Global Admin', () => {
		render(UsersTableTestHost, {
			users: buildUsers(),
			isGlobalAdmin: true
		});

		expect(screen.getByRole('button', { name: /^Delete$/i })).toBeInTheDocument();
	});
});
