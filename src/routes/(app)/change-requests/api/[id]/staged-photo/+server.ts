import { json } from '@sveltejs/kit';
import { fetchStagedPhotoBinary } from '#lib/server/api.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	parsePositiveIntId,
	requireActiveFamilyBff,
	requireAuthBff
} from '#lib/server/bff.js';
import type { RequestHandler } from './$types';

const ALLOWED_IMAGE_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const GET: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const isAdmin =
		auth.user.globalAdmin || auth.user.role === 'ADMIN' || auth.user.role === 'FAMILY_ADMIN';
	if (!isAdmin) {
		return json({ code: 'FORBIDDEN', message: 'Administrator access required.' }, { status: 403 });
	}

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const requestId = parsePositiveIntId(params.id);
	if (requestId === null) {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid change request identifier.' },
			{ status: 400 }
		);
	}

	try {
		const { contentType, body } = await fetchStagedPhotoBinary(auth.token, requestId);
		const normalizedType = contentType.split(';')[0].trim().toLowerCase();
		const safeType = ALLOWED_IMAGE_TYPES.has(normalizedType) ? normalizedType : 'image/jpeg';

		return new Response(body, {
			status: 200,
			headers: {
				'Content-Type': safeType,
				'Cache-Control': 'private, no-store',
				'X-Content-Type-Options': 'nosniff'
			}
		});
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
