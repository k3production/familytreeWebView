import { ADMIN_CONTACT_EMAIL } from '$app/env/private';
import { fail, redirect } from '@sveltejs/kit';
import { ApiError, getCurrentUser, loginWithCredentials, switchFamily } from '#lib/server/api.js';
import {
	clearPendingAuthCookie,
	parseJwtUser,
	PENDING_AUTH_TOKEN_COOKIE,
	revokeToken,
	setAuthCookie,
	setPendingAuthCookie
} from '#lib/server/auth.js';
import type { FamilyMembershipRole } from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';

const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;

export interface LoginFamilyOption {
	id: number;
	name: string;
	role: FamilyMembershipRole;
}

export interface PendingFamilySelection {
	username: string;
	families: LoginFamilyOption[];
}

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	if (locals.user) {
		redirect(303, '/');
	}

	const pendingToken = cookies.get(PENDING_AUTH_TOKEN_COOKIE) ?? null;
	let pendingFamilySelection: PendingFamilySelection | null = null;

	if (pendingToken) {
		const pendingUser = parseJwtUser(pendingToken);

		if (!pendingUser || pendingUser.globalAdmin) {
			clearPendingAuthCookie(cookies);
		} else {
			setHeaders({
				'Cache-Control': 'no-store, private',
				Pragma: 'no-cache'
			});

			try {
				const currentUser = await getCurrentUser(pendingToken);
				const memberships = Array.isArray(currentUser.memberships) ? currentUser.memberships : [];

				if (memberships.length > 1) {
					pendingFamilySelection = {
						username: pendingUser.username,
						families: memberships.map((membership) => ({
							id: membership.familyId,
							name: membership.familyName,
							role: membership.role
						}))
					};
				} else {
					clearPendingAuthCookie(cookies);
				}
			} catch {
				clearPendingAuthCookie(cookies);
			}
		}
	}

	return {
		adminContactEmail: ADMIN_CONTACT_EMAIL,
		pendingFamilySelection
	};
};

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const formData = await request.formData();
		const usernameEntry = formData.get('username');
		const passwordEntry = formData.get('password');

		const username = typeof usernameEntry === 'string' ? usernameEntry.trim() : '';
		const password = typeof passwordEntry === 'string' ? passwordEntry : '';

		if (!username || !password) {
			return fail(400, {
				username,
				errorKey: 'login.error.missingCredentials' as const
			});
		}

		try {
			const authResponse = await loginWithCredentials({ username, password });

			if (!authResponse.accessToken) {
				return fail(502, {
					username,
					errorKey: 'login.error.incompleteSignIn' as const
				});
			}

			const isGlobalAdmin = authResponse.globalAdmin || authResponse.role === 'ADMIN';
			const memberships = Array.isArray(authResponse.memberships) ? authResponse.memberships : [];

			if (!isGlobalAdmin) {
				if (memberships.length > 1) {
					setPendingAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
					return {
						step: 'select-family' as const
					};
				} else if (memberships.length === 1 && authResponse.activeFamilyId == null) {
					const switched = await switchFamily(authResponse.accessToken, {
						familyId: memberships[0].familyId
					});

					if (!switched.accessToken) {
						return fail(502, {
							username,
							errorKey: 'login.error.incompleteSignIn' as const
						});
					}

					revokeToken(authResponse.accessToken);
					setAuthCookie(cookies, switched.accessToken, switched.expiresIn);
					clearPendingAuthCookie(cookies);
				} else {
					setAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
					clearPendingAuthCookie(cookies);
				}
			}
			// Global admins sign in directly to Global Administration and can switch families inside the app.
			else {
				setAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
				clearPendingAuthCookie(cookies);
			}
		} catch (err) {
			if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
				return fail(401, {
					username,
					errorKey: 'login.error.invalidCredentials' as const
				});
			}

			return fail(503, {
				username,
				errorKey: 'login.error.serviceUnavailable' as const
			});
		}

		redirect(303, '/');
	},

	selectFamily: async ({ request, cookies }) => {
		const pendingToken = cookies.get(PENDING_AUTH_TOKEN_COOKIE) ?? null;
		const pendingUser = pendingToken ? parseJwtUser(pendingToken) : null;

		if (!pendingToken || !pendingUser) {
			clearPendingAuthCookie(cookies);
			return fail(401, {
				errorKey: 'login.error.sessionExpired' as const
			});
		}

		const formData = await request.formData();
		const familyIdEntry = formData.get('familyId');
		const selectedFamily = typeof familyIdEntry === 'string' ? familyIdEntry.trim() : '';

		if (!selectedFamily) {
			return fail(400, {
				selectedFamily,
				errorKey: 'login.error.familyRequired' as const
			});
		}

		if (!POSITIVE_INT_PATTERN.test(selectedFamily)) {
			return fail(400, {
				selectedFamily,
				errorKey: 'login.error.invalidFamily' as const
			});
		}

		const familyId = Number(selectedFamily);

		try {
			const switched = await switchFamily(pendingToken, { familyId });

			if (!switched.accessToken) {
				return fail(502, {
					selectedFamily,
					errorKey: 'login.error.incompleteSignIn' as const
				});
			}

			revokeToken(pendingToken);
			setAuthCookie(cookies, switched.accessToken, switched.expiresIn);
			clearPendingAuthCookie(cookies);
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					clearPendingAuthCookie(cookies);
					return fail(401, {
						errorKey: 'login.error.sessionExpired' as const
					});
				}
				if (err.status === 400 || err.status === 403 || err.status === 404) {
					return fail(400, {
						selectedFamily,
						errorKey: 'login.error.invalidFamily' as const
					});
				}
			}

			return fail(503, {
				selectedFamily,
				errorKey: 'login.error.switchFamilyFailed' as const
			});
		}

		redirect(303, '/');
	},

	cancelFamilySelection: ({ cookies }) => {
		const pendingToken = cookies.get(PENDING_AUTH_TOKEN_COOKIE) ?? null;
		if (pendingToken) {
			revokeToken(pendingToken);
		}
		clearPendingAuthCookie(cookies);
		return { cancelled: true as const };
	}
};
