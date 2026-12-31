import { json } from '@sveltejs/kit';
import { deletePartnership, updatePartnership } from '#lib/server/api.js';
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
import type { PartnershipStatus, UpdatePartnershipRequest } from '#lib/types/api.js';
import type { RequestHandler } from './$types';

const VALID_STATUS: ReadonlySet<string> = new Set(['SPOUSE', 'EX_SPOUSE']);

function trimOptional(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

export const PUT: RequestHandler = async ({ params, request, url, locals, cookies }) => {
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

	const partnershipId = parsePositiveIntId(params.id);
	if (partnershipId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid partnership ID.' }, { status: 400 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid request body.' }, { status: 400 });
	}

	if (!body || typeof body !== 'object') {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid partnership payload.' },
			{ status: 400 }
		);
	}

	const raw = body as Record<string, unknown>;
	const statusRaw = trimOptional(raw.status) ?? 'SPOUSE';
	if (!VALID_STATUS.has(statusRaw)) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Invalid partnership status.',
				fieldErrors: { status: 'Invalid partnership status.' }
			},
			{ status: 400 }
		);
	}

	const startDate = trimOptional(raw.startDate);
	const endDate = trimOptional(raw.endDate);
	const payload: UpdatePartnershipRequest = {
		status: statusRaw as PartnershipStatus,
		...(startDate ? { startDate } : {}),
		...(endDate ? { endDate } : {})
	};

	try {
		const outcome = await updatePartnership(auth.token, partnershipId, payload);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return json({
			id: outcome.data.id,
			personAId: outcome.data.personAId,
			personBId: outcome.data.personBId,
			status: outcome.data.status,
			startDate: outcome.data.startDate ?? null,
			endDate: outcome.data.endDate ?? null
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
		hasRelationshipWriteAccess
	);
	if (permError) return permError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const partnershipId = parsePositiveIntId(params.id);
	if (partnershipId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid partnership ID.' }, { status: 400 });
	}

	try {
		const outcome = await deletePartnership(auth.token, partnershipId);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return new Response(null, { status: 204 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
