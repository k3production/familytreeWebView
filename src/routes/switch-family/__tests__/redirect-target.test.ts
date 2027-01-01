import { describe, expect, it } from 'vitest';
import type { SessionUser } from '#lib/types/api.js';
import { resolvePostSwitchRedirectPath, sanitizeRedirectPath } from '../redirect-target.js';

function makeUser(overrides: Partial<SessionUser> = {}): SessionUser {
	return {
		username: 'admin',
		role: 'ADMIN',
		globalAdmin: true,
		activeFamilyId: null,
		authorities: ['ROLE_ADMIN'],
		exp: Math.floor(Date.now() / 1000) + 3600,
		...overrides
	};
}

describe('sanitizeRedirectPath', () => {
	it('returns / for non-strings, external URLs, protocol-relative URLs, and /login', () => {
		expect(sanitizeRedirectPath(null)).toBe('/');
		expect(sanitizeRedirectPath('')).toBe('/');
		expect(sanitizeRedirectPath('https://example.com')).toBe('/');
		expect(sanitizeRedirectPath('//example.com')).toBe('/');
		expect(sanitizeRedirectPath('/login')).toBe('/');
		expect(sanitizeRedirectPath('/login?next=/')).toBe('/');
	});

	it('preserves valid internal paths', () => {
		expect(sanitizeRedirectPath('/people/search')).toBe('/people/search');
		expect(sanitizeRedirectPath('  /settings/users  ')).toBe('/settings/users');
	});
});

describe('resolvePostSwitchRedirectPath', () => {
	it('redirects away from /settings/families when global admin switches into a family', () => {
		const familyContextAdmin = makeUser({ activeFamilyId: 1 });
		expect(resolvePostSwitchRedirectPath('/settings/families', familyContextAdmin)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/settings/families?page=1', familyContextAdmin)).toBe(
			'/'
		);
	});

	it('allows /settings/families when switching back to global admin context', () => {
		const globalAdmin = makeUser({ activeFamilyId: null });
		expect(resolvePostSwitchRedirectPath('/settings/families', globalAdmin)).toBe(
			'/settings/families'
		);
	});

	it('redirects away from family-admin-only pages when switching to global admin context', () => {
		const globalAdmin = makeUser({ activeFamilyId: null });
		expect(resolvePostSwitchRedirectPath('/settings/import', globalAdmin)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/change-requests', globalAdmin)).toBe('/');
	});

	it('allows family-admin-only pages when switching to another family as admin', () => {
		const familyContextAdmin = makeUser({ activeFamilyId: 2 });
		expect(resolvePostSwitchRedirectPath('/settings/import', familyContextAdmin)).toBe(
			'/settings/import'
		);
		expect(resolvePostSwitchRedirectPath('/change-requests', familyContextAdmin)).toBe(
			'/change-requests'
		);
	});

	it('allows /backup-restore for global admin in both global and family contexts and for family admin', () => {
		const globalAdmin = makeUser({ activeFamilyId: null });
		const familyContextAdmin = makeUser({ activeFamilyId: 2 });
		const familyAdmin = makeUser({
			username: 'fadmin',
			role: 'FAMILY_ADMIN',
			globalAdmin: false,
			activeFamilyId: 2,
			authorities: ['ROLE_FAMILY_ADMIN']
		});
		expect(resolvePostSwitchRedirectPath('/backup-restore', globalAdmin)).toBe('/backup-restore');
		expect(resolvePostSwitchRedirectPath('/backup-restore', familyContextAdmin)).toBe(
			'/backup-restore'
		);
		expect(resolvePostSwitchRedirectPath('/backup-restore', familyAdmin)).toBe('/backup-restore');
	});

	it('redirects away from admin pages when a user switches to a family where they have USER role', () => {
		const regularUser = makeUser({
			username: 'alice',
			role: 'USER',
			globalAdmin: false,
			activeFamilyId: 2,
			authorities: ['ROLE_USER', 'PERSON_READ']
		});
		expect(resolvePostSwitchRedirectPath('/settings/users', regularUser)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/settings/additional-information', regularUser)).toBe(
			'/'
		);
		expect(resolvePostSwitchRedirectPath('/settings/import', regularUser)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/change-requests', regularUser)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/backup-restore', regularUser)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/people/add', regularUser)).toBe('/');
	});

	it('redirects away from family-scoped person and tree detail routes on family switch', () => {
		const familyContextAdmin = makeUser({ activeFamilyId: 2 });
		expect(resolvePostSwitchRedirectPath('/tree/someOpaqueToken', familyContextAdmin)).toBe('/');
		expect(resolvePostSwitchRedirectPath('/people/someOpaqueToken', familyContextAdmin)).toBe('/');
	});

	it('keeps shared routes like /people/search, /settings/users, and /people/add when permitted', () => {
		const familyContextAdmin = makeUser({ activeFamilyId: 1 });
		expect(resolvePostSwitchRedirectPath('/people/search', familyContextAdmin)).toBe(
			'/people/search'
		);
		expect(resolvePostSwitchRedirectPath('/settings/users', familyContextAdmin)).toBe(
			'/settings/users'
		);
		expect(resolvePostSwitchRedirectPath('/people/add', familyContextAdmin)).toBe('/people/add');
	});

	it('falls back to / when targetUser is null', () => {
		expect(resolvePostSwitchRedirectPath('/settings/families', null)).toBe('/');
	});
});
