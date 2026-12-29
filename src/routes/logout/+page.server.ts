import { dev } from '$app/env';
import { redirect } from '@sveltejs/kit';
import { logoutSession } from '#lib/server/api.js';
import { ACCESS_TOKEN_COOKIE, clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	redirect(303, locals.user ? '/' : '/login');
};

export const actions: Actions = {
	default: async ({ cookies, locals, setHeaders }) => {
		const token = locals.token ?? cookies.get(ACCESS_TOKEN_COOKIE) ?? null;

		if (token) {
			// Immediately invalidate the JWT in the BFF so it cannot be reused
			revokeToken(token);

			// Best-effort backend session/token invalidation
			try {
				await logoutSession(token);
			} catch {
				// Proceed with local invalidation even if backend logout is unavailable
			}
		}

		clearAuthCookie(cookies);
		locals.user = null;
		locals.token = null;

		setHeaders({
			'Cache-Control': 'no-store, private',
			Pragma: 'no-cache',
			...(!dev ? { 'Clear-Site-Data': '"cookies", "cache", "storage"' } : {})
		});

		redirect(303, '/login');
	}
};
