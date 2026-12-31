import { fail, redirect } from '@sveltejs/kit';
import { ApiError, switchFamily } from '#lib/server/api.js';
import { clearAuthCookie, parseJwtUser, revokeToken, setAuthCookie } from '#lib/server/auth.js';
import type { SessionUser } from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';
import { resolvePostSwitchRedirectPath, sanitizeRedirectPath } from './redirect-target.js';

const GLOBAL_SELECTION_VALUE = 'global';
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;

export const load: PageServerLoad = ({ locals }) => {
	redirect(303, locals.user ? '/' : '/login');
};

export const actions: Actions = {
	default: async ({ request, cookies, locals }) => {
		if (!locals.user || !locals.token) {
			redirect(303, '/login');
		}

		const formData = await request.formData();
		const familyIdEntry = formData.get('familyId');
		const selected = typeof familyIdEntry === 'string' ? familyIdEntry.trim() : '';
		const redirectTo = sanitizeRedirectPath(formData.get('redirectTo'));

		let targetFamilyId: number | null;

		if (selected === GLOBAL_SELECTION_VALUE) {
			if (!locals.user.globalAdmin) {
				return fail(403, { errorKey: 'login.error.invalidFamily' as const });
			}
			targetFamilyId = null;
		} else if (POSITIVE_INT_PATTERN.test(selected)) {
			targetFamilyId = Number(selected);
		} else {
			return fail(400, { errorKey: 'login.error.invalidFamily' as const });
		}

		if (locals.user.activeFamilyId === targetFamilyId) {
			redirect(303, redirectTo);
		}

		let nextUser: SessionUser | null;
		try {
			const switched = await switchFamily(locals.token, { familyId: targetFamilyId });

			if (!switched.accessToken) {
				return fail(502, { errorKey: 'login.error.switchFamilyFailed' as const });
			}

			nextUser = parseJwtUser(switched.accessToken);
			revokeToken(locals.token);
			setAuthCookie(cookies, switched.accessToken, switched.expiresIn);
		} catch (err) {
			if (err instanceof ApiError && err.status === 401) {
				revokeToken(locals.token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}

			return fail(503, { errorKey: 'login.error.switchFamilyFailed' as const });
		}

		redirect(303, resolvePostSwitchRedirectPath(redirectTo, nextUser));
	}
};
