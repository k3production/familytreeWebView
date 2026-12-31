import { error, redirect } from '@sveltejs/kit';
import { ApiError, getCurrentUser } from '#lib/server/api.js';
import {
	clearAuthCookie,
	hasPersonWriteAccess,
	hasPhotoWriteAccess,
	revokeToken
} from '#lib/server/auth.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
	locals,
	cookies
}): Promise<{
	activeFamilyId: number | null;
	canUploadPhoto: boolean;
	canManageUsers: boolean;
}> => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	let canWritePerson = hasPersonWriteAccess(locals.user);
	let canUploadPhoto = hasPhotoWriteAccess(locals.user);

	if (!canWritePerson || !canUploadPhoto) {
		try {
			const currentUser = await getCurrentUser(locals.token);
			canWritePerson =
				canWritePerson || hasPersonWriteAccess(locals.user, currentUser.controllerAccess);
			canUploadPhoto =
				canUploadPhoto || hasPhotoWriteAccess(locals.user, currentUser.controllerAccess);
		} catch (err) {
			if (err instanceof ApiError && err.status === 401) {
				revokeToken(locals.token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}
		}
	}

	if (!canWritePerson) {
		error(403, 'Person write access is required to view this page.');
	}

	const canManageUsers =
		locals.user.globalAdmin || locals.user.role === 'ADMIN' || locals.user.role === 'FAMILY_ADMIN';

	return {
		activeFamilyId: locals.user.activeFamilyId,
		canUploadPhoto,
		canManageUsers
	};
};
