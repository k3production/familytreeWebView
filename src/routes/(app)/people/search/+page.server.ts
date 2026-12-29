import { redirect } from '@sveltejs/kit';
import { ApiError, getCurrentUser } from '#lib/server/api.js';
import { clearAuthCookie, hasPersonWriteAccess, revokeToken } from '#lib/server/auth.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
	locals,
	cookies
}): Promise<{
	activeFamilyId: number | null;
	canAddPerson: boolean;
}> => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	let canAddPerson = hasPersonWriteAccess(locals.user);

	if (!canAddPerson) {
		try {
			const currentUser = await getCurrentUser(locals.token);
			canAddPerson = hasPersonWriteAccess(locals.user, currentUser.controllerAccess);
		} catch (err) {
			if (err instanceof ApiError && err.status === 401) {
				revokeToken(locals.token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}
		}
	}

	return {
		activeFamilyId: locals.user.activeFamilyId,
		canAddPerson
	};
};
