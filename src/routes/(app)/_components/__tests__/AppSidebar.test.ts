import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import AppSidebarTestHost from './AppSidebarTestHost.svelte';

afterEach(() => {
	cleanup();
});

describe('AppSidebar role and context scoping', () => {
	it('omits the entire Settings module from the DOM for regular USER accounts', () => {
		render(AppSidebarTestHost, {
			isGlobalAdmin: false,
			userRole: 'USER',
			activeFamilyId: 1,
			canAccessImport: true
		});

		expect(screen.queryByRole('button', { name: /Settings/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Families/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Users/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Additional Information/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Import/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Change Requests/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Backup & Restore/i })).not.toBeInTheDocument();
	});

	it('shows Families, Users, Additional Info, and Backup & Restore (but not Import or Change Requests) for Global Admin in Global Administration', () => {
		render(AppSidebarTestHost, {
			isGlobalAdmin: true,
			userRole: 'ADMIN',
			activeFamilyId: null,
			canAccessImport: true,
			pendingChangeRequestCount: 3
		});

		expect(screen.getByRole('link', { name: /Families/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Users/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Additional Information/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Backup & Restore/i })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Import/i })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Change Requests/i })).not.toBeInTheDocument();
	});

	it('treats Global Admin inside a family as Family Admin (no Families link, Import and Backup & Restore shown)', () => {
		render(AppSidebarTestHost, {
			isGlobalAdmin: true,
			userRole: 'ADMIN',
			activeFamilyId: 1,
			canAccessImport: true
		});

		expect(screen.queryByRole('link', { name: /Families/i })).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Users/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Additional Information/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Import/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Backup & Restore/i })).toBeInTheDocument();
	});

	it('hides Families for FAMILY_ADMIN', () => {
		render(AppSidebarTestHost, {
			isGlobalAdmin: false,
			userRole: 'FAMILY_ADMIN',
			activeFamilyId: 1,
			canAccessImport: true
		});

		expect(screen.queryByRole('link', { name: /Families/i })).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Users/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Additional Information/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Import/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Change Requests/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Backup & Restore/i })).toBeInTheDocument();
		expect(screen.queryByTestId('pending-change-requests-badge')).not.toBeInTheDocument();
	});

	it('shows pending notification badge on Change Requests for family admins when count > 0', () => {
		render(AppSidebarTestHost, {
			isGlobalAdmin: false,
			userRole: 'FAMILY_ADMIN',
			activeFamilyId: 1,
			canAccessImport: true,
			pendingChangeRequestCount: 5
		});

		const badge = screen.getByTestId('pending-change-requests-badge');
		expect(badge).toHaveTextContent('5');
		expect(badge).toHaveTextContent('5 pending approvals');
	});
});
