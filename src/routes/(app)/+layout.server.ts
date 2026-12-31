import { FOOTER_CONTACT_EMAIL, FOOTER_CONTACT_INFO, FOOTER_COPYRIGHT } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { ApiError, getChangeRequests, getCurrentUser, getFamilies } from '#lib/server/api.js';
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
		const currentUser = await getCurrentUser(locals.token);
		if (currentUser.mustChangePassword) {
			revokeToken(locals.token);
			clearAuthCookie(cookies);
			redirect(303, '/login');
		}

		controllerAccess = currentUser.controllerAccess ?? null;

		if (locals.user.globalAdmin) {
			const page = await getFamilies(locals.token, { page: 0, size: 100, sort: 'name,asc' });
			if (Array.isArray(page.content)) {
				availableFamilies = page.content.map((family) => ({
					id: family.id,
					name: family.name
				}));
			}
		} else if (Array.isArray(currentUser.memberships)) {
			availableFamilies = currentUser.memberships.map((membership) => ({
				id: membership.familyId,
				name: membership.familyName
			}));
		}
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			revokeToken(locals.token);
			clearAuthCookie(cookies);
			redirect(303, '/login');
		}
		if (typeof err === 'object' && err !== null && 'status' in err && 'location' in err) {
			throw err;
		}
		availableFamilies = [];
	}

	const isFamilyAdminContext =
		locals.user.activeFamilyId !== null &&
		(locals.user.globalAdmin ||
			locals.user.role === 'ADMIN' ||
			locals.user.role === 'FAMILY_ADMIN');

	let pendingChangeRequestCount = 0;
	if (isFamilyAdminContext) {
		try {
			const pendingPage = await getChangeRequests(locals.token, {
				status: 'PENDING',
				page: 0,
				size: 1
			});
			if (Number.isFinite(pendingPage.totalElements) && pendingPage.totalElements > 0) {
				pendingChangeRequestCount = pendingPage.totalElements;
			}
		} catch {
			// Best-effort notification badge count
		}
	}

	return {
		username: locals.user.username,
		userRole: locals.user.role,
		isGlobalAdmin: locals.user.globalAdmin,
		activeFamilyId: locals.user.activeFamilyId,
		canAccessImport: isFamilyAdminContext && hasImportAccess(locals.user, controllerAccess),
		canAddPerson: hasPersonWriteAccess(locals.user, controllerAccess),
		pendingChangeRequestCount,
		availableFamilies,
		footer: {
			copyright: FOOTER_COPYRIGHT,
			contactInfo: FOOTER_CONTACT_INFO,
			contactEmail: FOOTER_CONTACT_EMAIL
		}
	};
};
