import { json } from '@sveltejs/kit';
import { searchPersons, switchFamily } from '#lib/server/api.js';
import { revokeToken } from '#lib/server/auth.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	projectPersonSummary,
	requireAuthBff
} from '#lib/server/bff.js';
import type { RequestHandler } from './$types';

const MAX_SEARCH_SIZE = 20;

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const isAdmin =
		auth.user.globalAdmin || auth.user.role === 'ADMIN' || auth.user.role === 'FAMILY_ADMIN';
	if (!isAdmin) {
		return json({ code: 'FORBIDDEN', message: 'Administrator access required.' }, { status: 403 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid request body.' }, { status: 400 });
	}

	if (!body || typeof body !== 'object') {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid search criteria.' }, { status: 400 });
	}

	const raw = body as Record<string, unknown>;
	const fullName = typeof raw.fullName === 'string' ? raw.fullName.trim() : '';
	const requestedSize = typeof raw.size === 'number' && Number.isInteger(raw.size) ? raw.size : 8;
	const size = Math.min(Math.max(requestedSize, 1), MAX_SEARCH_SIZE);

	if (!fullName) {
		return json({ content: [] });
	}

	// Family-scoped admins search directly in their active family
	if (auth.user.activeFamilyId !== null) {
		try {
			const page = await searchPersons(auth.token, { fullName }, { page: 0, size });
			const content = Array.isArray(page?.content)
				? page.content.map((p) => projectPersonSummary(p, auth.user.activeFamilyId))
				: [];
			return json({ content });
		} catch (err) {
			return mapApiErrorToBffResponse(err, auth.token, cookies);
		}
	}

	// Global Admin in Global Administration mode: require explicit target familyId
	if (!auth.user.globalAdmin) {
		return json(
			{ code: 'FORBIDDEN', message: 'Global Administrator access required.' },
			{ status: 403 }
		);
	}

	const familyId =
		typeof raw.familyId === 'number' && Number.isInteger(raw.familyId) && raw.familyId > 0
			? raw.familyId
			: null;
	if (familyId === null) {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'A valid familyId is required.' },
			{ status: 400 }
		);
	}

	let scopedToken: string | null = null;
	try {
		const switched = await switchFamily(auth.token, { familyId });
		if (!switched.accessToken) {
			return json(
				{ code: 'SERVER_ERROR', message: 'Unable to scope family search.' },
				{ status: 502 }
			);
		}
		scopedToken = switched.accessToken;

		const page = await searchPersons(scopedToken, { fullName }, { page: 0, size });
		const content = Array.isArray(page?.content)
			? page.content.map((p) => projectPersonSummary(p, familyId))
			: [];
		return json({ content });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	} finally {
		if (scopedToken) {
			revokeToken(scopedToken);
		}
	}
};
