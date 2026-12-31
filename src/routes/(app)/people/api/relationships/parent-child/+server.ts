import { json } from '@sveltejs/kit';
import { createParentChild } from '#lib/server/api.js';
import { hasRelationshipWriteAccess } from '#lib/server/auth.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	pendingApprovalResponse,
	requireActiveFamilyBff,
	requireAuthBff,
	requireWriteAccessBff
} from '#lib/server/bff.js';
import type { RequestHandler } from './$types';

function parsePositiveNumber(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const permError = await requireWriteAccessBff(
		auth.user,
		auth.token,
		cookies,
		hasRelationshipWriteAccess
	);
	if (permError) return permError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid request body.' }, { status: 400 });
	}

	if (!body || typeof body !== 'object') {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid relationship payload.' },
			{ status: 400 }
		);
	}

	const raw = body as Record<string, unknown>;
	const parentId = parsePositiveNumber(raw.parentId);
	const childId = parsePositiveNumber(raw.childId);

	if (parentId === null || childId === null || parentId === childId) {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Valid distinct parentId and childId are required.' },
			{ status: 400 }
		);
	}

	try {
		const outcome = await createParentChild(auth.token, { parentId, childId });
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return json(
			{ id: outcome.data.id, parentId: outcome.data.parentId, childId: outcome.data.childId },
			{ status: 201 }
		);
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
