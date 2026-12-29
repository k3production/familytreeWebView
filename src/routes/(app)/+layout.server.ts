import { FOOTER_CONTACT_EMAIL, FOOTER_CONTACT_INFO, FOOTER_COPYRIGHT } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { ApiError, getCurrentUser, getFamilies } from '#lib/server/api.js';
import {
	clearAuthCookie,
	hasImportAccess,
	hasPersonWriteAccess,
	revokeToken
} from '#lib/server/auth.js';
import type { LayoutServerLoad } from './$types';

export interface SwitchableFamily {
	id: number;
	name: string;
}

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	let availableFamilies: SwitchableFamily[] = [];
	let controllerAccess: Record<string, 'READ' | 'READ_WRITE'> | null = null;

	try {
		if (locals.user.globalAdmin) {
			const page = await getFamilies(locals.token, { page: 0, size: 100, sort: 'name,asc' });
			if (Array.isArray(page.content)) {
				availableFamilies = page.content.map((family) => ({
					id: family.id,
					name: family.name
				}));
			}
		} else {
			const currentUser = await getCurrentUser(locals.token);
			controllerAccess = currentUser.controllerAccess ?? null;
			if (Array.isArray(currentUser.memberships)) {
				availableFamilies = currentUser.memberships.map((membership) => ({
					id: membership.familyId,
					name: membership.familyName
				}));
			}
		}
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			revokeToken(locals.token);
			clearAuthCookie(cookies);
			redirect(303, '/login');
		}
		availableFamilies = [];
	}

	return {
		username: locals.user.username,
		userRole: locals.user.role,
		isGlobalAdmin: locals.user.globalAdmin,
		activeFamilyId: locals.user.activeFamilyId,
		canAccessImport: hasImportAccess(locals.user, controllerAccess),
		canAddPerson: hasPersonWriteAccess(locals.user, controllerAccess),
		availableFamilies,
		footer: {
			copyright: FOOTER_COPYRIGHT,
			contactInfo: FOOTER_CONTACT_INFO,
			contactEmail: FOOTER_CONTACT_EMAIL
		}
	};
};
