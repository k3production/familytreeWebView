import { json } from '@sveltejs/kit';
import { deletePersonPhoto, fetchPersonPhotoBinary } from '#lib/server/api.js';
import { hasPhotoWriteAccess } from '#lib/server/auth.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	parsePositiveIntId,
	pendingApprovalResponse,
	requireActiveFamilyBff,
	requireAuthBff,
	requireWriteAccessBff
} from '#lib/server/bff.js';
import type { RequestHandler } from './$types';

const ALLOWED_IMAGE_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const GET: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = parsePositiveIntId(params.id);
	const photoId = parsePositiveIntId(params.photoId);
	if (personId === null || photoId === null) {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid photo identifier.' },
			{ status: 400 }
		);
	}

	try {
		const { contentType, body } = await fetchPersonPhotoBinary(auth.token, personId, photoId);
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

export const DELETE: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const permError = await requireWriteAccessBff(
		auth.user,
		auth.token,
		cookies,
		hasPhotoWriteAccess
	);
	if (permError) return permError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = parsePositiveIntId(params.id);
	const photoId = parsePositiveIntId(params.photoId);
	if (personId === null || photoId === null) {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid photo identifier.' },
			{ status: 400 }
		);
	}

	try {
		const outcome = await deletePersonPhoto(auth.token, personId, photoId);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return new Response(null, { status: 204 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
