import { json } from '@sveltejs/kit';
import { uploadPersonPhoto } from '#lib/server/api.js';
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

const MAX_PHOTO_BYTES = 1_048_576;
const ALLOWED_PHOTO_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const POST: RequestHandler = async ({ params, request, url, locals, cookies }) => {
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
	if (personId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid person ID.' }, { status: 400 });
	}

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid multipart payload.' },
			{ status: 400 }
		);
	}

	const fileEntry = formData.get('file');
	if (!(fileEntry instanceof File) || fileEntry.size <= 0) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'A non-empty photo file is required.',
				fieldErrors: { photo: 'A non-empty photo file is required.' }
			},
			{ status: 400 }
		);
	}

	if (fileEntry.size > MAX_PHOTO_BYTES) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Photo must be 1 MB or smaller.',
				fieldErrors: { photo: 'Photo must be 1 MB or smaller.' }
			},
			{ status: 400 }
		);
	}

	const mimeType = fileEntry.type.trim().toLowerCase();
	if (!ALLOWED_PHOTO_TYPES.has(mimeType)) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Only JPEG, PNG, and WebP images are supported.',
				fieldErrors: { photo: 'Only JPEG, PNG, and WebP images are supported.' }
			},
			{ status: 400 }
		);
	}

	try {
		const outcome = await uploadPersonPhoto(auth.token, personId, fileEntry, { primary: true });
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return json({ id: outcome.data.id }, { status: 201 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
