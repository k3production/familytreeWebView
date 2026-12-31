import { json } from '@sveltejs/kit';
import { deleteParentChild } from '#lib/server/api.js';
import { hasRelationshipWriteAccess } from '#lib/server/auth.js';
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

export const DELETE: RequestHandler = async ({ params, request, url, locals, cookies }) => {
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

	const relationshipId = parsePositiveIntId(params.id);
	if (relationshipId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid relationship ID.' }, { status: 400 });
	}

	try {
		const outcome = await deleteParentChild(auth.token, relationshipId);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return new Response(null, { status: 204 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
