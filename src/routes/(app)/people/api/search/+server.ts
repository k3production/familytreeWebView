import { json } from '@sveltejs/kit';
import { searchPersons } from '#lib/server/api.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	projectPersonSummary,
	requireActiveFamilyBff,
	requireAuthBff
} from '#lib/server/bff.js';
import type { RequestHandler } from './$types';

const MAX_SEARCH_SIZE = 20;

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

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
	const alias = typeof raw.alias === 'string' ? raw.alias.trim() : '';
	const requestedSize = typeof raw.size === 'number' && Number.isInteger(raw.size) ? raw.size : 10;
	const size = Math.min(Math.max(requestedSize, 1), MAX_SEARCH_SIZE);

	if (!fullName && !alias) {
		return json({ content: [] });
	}

	try {
		const page = await searchPersons(
			auth.token,
			{
				...(fullName ? { fullName } : {}),
				...(alias ? { alias } : {})
			},
			{ page: 0, size }
		);
		const content = Array.isArray(page?.content)
			? page.content.map((p) => projectPersonSummary(p, auth.user.activeFamilyId))
			: [];
		return json({ content });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
