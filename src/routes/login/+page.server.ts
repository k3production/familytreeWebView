import { ADMIN_CONTACT_EMAIL } from '$app/env/private';
import { fail, redirect, type Cookies } from '@sveltejs/kit';
import {
	ApiError,
	changeOwnPassword,
	getCurrentUser,
	getFamilies,
	loginWithCredentials,
	switchFamily
} from '#lib/server/api.js';
import {
	clearPendingAuthCookie,
	parseJwtUser,
	PENDING_AUTH_TOKEN_COOKIE,
	revokeToken,
	setAuthCookie,
	setPendingAuthCookie
} from '#lib/server/auth.js';
import type { AuthTokenResponse, FamilyMembershipRole } from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';

const GLOBAL_SELECTION_VALUE = 'global';
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export interface LoginFamilyOption {
	id: number;
	name: string;
	role?: FamilyMembershipRole;
}

export interface PendingFamilySelection {
	username: string;
	isGlobalAdmin: boolean;
	families: LoginFamilyOption[];
}

export interface PendingPasswordChange {
	username: string;
}

async function finishOrQueueNextLoginStep(
	authResponse: AuthTokenResponse,
	cookies: Cookies
): Promise<{ step: 'change-password' | 'select-family' } | null> {
	if (authResponse.mustChangePassword) {
		setPendingAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
		return { step: 'change-password' };
	}

	const isGlobalAdmin = authResponse.globalAdmin || authResponse.role === 'ADMIN';
	const memberships = Array.isArray(authResponse.memberships) ? authResponse.memberships : [];

	if (isGlobalAdmin) {
		try {
			const page = await getFamilies(authResponse.accessToken, {
				page: 0,
				size: 100,
				sort: 'name,asc'
			});
			if (Array.isArray(page.content) && page.content.length > 0) {
				setPendingAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
				return { step: 'select-family' };
			}
		} catch {
			// If family listing fails, allow global admin into global administration directly.
		}

		setAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
		clearPendingAuthCookie(cookies);
		return null;
	}

	if (memberships.length > 1) {
		setPendingAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
		return { step: 'select-family' };
	}

	if (memberships.length === 1 && authResponse.activeFamilyId == null) {
		const switched = await switchFamily(authResponse.accessToken, {
			familyId: memberships[0].familyId
		});

		if (!switched.accessToken) {
			throw new Error('INCOMPLETE_SIGN_IN');
		}

		revokeToken(authResponse.accessToken);
		setAuthCookie(cookies, switched.accessToken, switched.expiresIn);
		clearPendingAuthCookie(cookies);
		return null;
	}

	setAuthCookie(cookies, authResponse.accessToken, authResponse.expiresIn);
	clearPendingAuthCookie(cookies);
	return null;
}

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	if (locals.user) {
		redirect(303, '/');
	}

	const pendingToken = cookies.get(PENDING_AUTH_TOKEN_COOKIE) ?? null;
	let pendingPasswordChange: PendingPasswordChange | null = null;
	let pendingFamilySelection: PendingFamilySelection | null = null;

	if (pendingToken) {
		const pendingUser = parseJwtUser(pendingToken);

		if (!pendingUser) {
			clearPendingAuthCookie(cookies);
		} else {
			setHeaders({
				'Cache-Control': 'no-store, private',
				Pragma: 'no-cache'
			});

			try {
				const currentUser = await getCurrentUser(pendingToken);

				if (currentUser.mustChangePassword) {
					pendingPasswordChange = {
						username: currentUser.username || pendingUser.username
					};
				} else if (currentUser.globalAdmin) {
					const page = await getFamilies(pendingToken, {
						page: 0,
						size: 100,
						sort: 'name,asc'
					});
					const families = Array.isArray(page.content)
						? page.content.map((family) => ({
								id: family.id,
								name: family.name
							}))
						: [];

					if (families.length > 0) {
						pendingFamilySelection = {
							username: currentUser.username || pendingUser.username,
							isGlobalAdmin: true,
							families
						};
					} else {
						clearPendingAuthCookie(cookies);
					}
				} else {
					const memberships = Array.isArray(currentUser.memberships) ? currentUser.memberships : [];

					if (memberships.length > 1) {
						pendingFamilySelection = {
							username: currentUser.username || pendingUser.username,
							isGlobalAdmin: false,
							families: memberships.map((membership) => ({
								id: membership.familyId,
								name: membership.familyName,
								role: membership.role
							}))
						};
					} else {
						clearPendingAuthCookie(cookies);
					}
				}
			} catch {
				clearPendingAuthCookie(cookies);
			}
		}
	}

	return {
		adminContactEmail: ADMIN_CONTACT_EMAIL,
		pendingPasswordChange,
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

			const nextStep = await finishOrQueueNextLoginStep(authResponse, cookies);
			if (nextStep) {
				return nextStep;
			}
		} catch (err) {
			if (err instanceof Error && err.message === 'INCOMPLETE_SIGN_IN') {
				return fail(502, {
					username,
					errorKey: 'login.error.incompleteSignIn' as const
				});
			}
			if (err instanceof ApiError) {
				if (err.status === 423) {
					return fail(423, {
						username,
						errorKey: 'login.error.accountLocked' as const
					});
				}
				if (err.status === 401 || err.status === 403) {
					return fail(401, {
						username,
						errorKey: 'login.error.invalidCredentials' as const
					});
				}
			}

			return fail(503, {
				username,
				errorKey: 'login.error.serviceUnavailable' as const
			});
		}

		redirect(303, '/');
	},

	changePassword: async ({ request, cookies }) => {
		const pendingToken = cookies.get(PENDING_AUTH_TOKEN_COOKIE) ?? null;
		const pendingUser = pendingToken ? parseJwtUser(pendingToken) : null;

		if (!pendingToken || !pendingUser) {
			clearPendingAuthCookie(cookies);
			return fail(401, {
				errorKey: 'login.error.sessionExpired' as const
			});
		}

		const formData = await request.formData();
		const currentPassword =
			typeof formData.get('currentPassword') === 'string'
				? (formData.get('currentPassword') as string)
				: '';
		const newPassword =
			typeof formData.get('newPassword') === 'string'
				? (formData.get('newPassword') as string)
				: '';
		const confirmPassword =
			typeof formData.get('confirmPassword') === 'string'
				? (formData.get('confirmPassword') as string)
				: '';

		if (!currentPassword || !newPassword || !confirmPassword) {
			return fail(400, {
				errorKey: 'login.changePassword.error.required' as const
			});
		}

		if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
			return fail(400, {
				errorKey: 'login.changePassword.error.length' as const
			});
		}

		if (newPassword !== confirmPassword) {
			return fail(400, {
				errorKey: 'login.changePassword.error.mismatch' as const
			});
		}

		if (newPassword === currentPassword) {
			return fail(400, {
				errorKey: 'login.changePassword.error.sameAsCurrent' as const
			});
		}

		try {
			await changeOwnPassword(pendingToken, {
				currentPassword,
				newPassword
			});

			const authResponse = await loginWithCredentials({
				username: pendingUser.username,
				password: newPassword
			});

			if (!authResponse.accessToken) {
				revokeToken(pendingToken);
				clearPendingAuthCookie(cookies);
				return fail(502, {
					errorKey: 'login.error.incompleteSignIn' as const
				});
			}

			revokeToken(pendingToken);

			const nextStep = await finishOrQueueNextLoginStep(authResponse, cookies);
			if (nextStep) {
				return nextStep;
			}
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 423) {
					revokeToken(pendingToken);
					clearPendingAuthCookie(cookies);
					return fail(423, {
						errorKey: 'login.error.accountLocked' as const
					});
				}
				if (err.status === 400 || err.status === 401) {
					return fail(err.status, {
						errorKey: 'login.changePassword.error.invalidCurrent' as const
					});
				}
			}

			return fail(503, {
				errorKey: 'login.changePassword.error.failed' as const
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

		if (selectedFamily === GLOBAL_SELECTION_VALUE) {
			if (!pendingUser.globalAdmin) {
				return fail(403, {
					selectedFamily,
					errorKey: 'login.error.invalidFamily' as const
				});
			}

			setAuthCookie(cookies, pendingToken);
			clearPendingAuthCookie(cookies);
			redirect(303, '/');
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
