import { json } from '@sveltejs/kit';
import { deletePerson, getPersonById, updatePerson } from '#lib/server/api.js';
import { hasPersonWriteAccess } from '#lib/server/auth.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	parsePositiveIntId,
	pendingApprovalResponse,
	projectPersonSummary,
	requireActiveFamilyBff,
	requireAuthBff,
	requireWriteAccessBff
} from '#lib/server/bff.js';
import type { PersonSex, PiiVisibility, UpdatePersonRequest } from '#lib/types/api.js';
import type { RequestHandler } from './$types';

const VALID_SEX: ReadonlySet<string> = new Set(['M', 'F']);
const VALID_PII_VISIBILITY: ReadonlySet<string> = new Set([
	'MASKED',
	'UNMASKED_TO_PARENTS',
	'UNMASKED_TO_ALL'
]);

function trimOptional(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

export const GET: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = parsePositiveIntId(params.id);
	if (personId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid person ID.' }, { status: 400 });
	}

	try {
		const person = await getPersonById(auth.token, personId);
		return json(projectPersonSummary(person, auth.user.activeFamilyId));
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};

export const PUT: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const permError = await requireWriteAccessBff(
		auth.user,
		auth.token,
		cookies,
		hasPersonWriteAccess
	);
	if (permError) return permError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = parsePositiveIntId(params.id);
	if (personId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid person ID.' }, { status: 400 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid request body.' }, { status: 400 });
	}

	if (!body || typeof body !== 'object') {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid person payload.' }, { status: 400 });
	}

	const raw = body as Record<string, unknown>;
	const fullName = trimOptional(raw.fullName);
	if (!fullName) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Full name is required.',
				fieldErrors: { fullName: 'Full name is required.' }
			},
			{ status: 400 }
		);
	}

	const sexRaw = trimOptional(raw.sex);
	if (sexRaw && !VALID_SEX.has(sexRaw)) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Invalid sex value.',
				fieldErrors: { sex: 'Invalid sex value.' }
			},
			{ status: 400 }
		);
	}

	const piiRaw = trimOptional(raw.piiVisibility);
	if (piiRaw && !VALID_PII_VISIBILITY.has(piiRaw)) {
		return json(
			{
				code: 'VALIDATION_ERROR',
				message: 'Invalid PII visibility value.',
				fieldErrors: { piiVisibility: 'Invalid PII visibility value.' }
			},
			{ status: 400 }
		);
	}

	const payload: UpdatePersonRequest = {
		fullName,
		...(trimOptional(raw.dateOfBirth) ? { dateOfBirth: trimOptional(raw.dateOfBirth) } : {}),
		...(trimOptional(raw.dateOfDeath) ? { dateOfDeath: trimOptional(raw.dateOfDeath) } : {}),
		...(trimOptional(raw.placeOfBirth) ? { placeOfBirth: trimOptional(raw.placeOfBirth) } : {}),
		...(sexRaw ? { sex: sexRaw as PersonSex } : {}),
		...(trimOptional(raw.alias) ? { alias: trimOptional(raw.alias) } : {}),
		...(trimOptional(raw.address) ? { address: trimOptional(raw.address) } : {}),
		...(piiRaw ? { piiVisibility: piiRaw as PiiVisibility } : {})
	};

	try {
		const outcome = await updatePerson(auth.token, personId, payload);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return json(projectPersonSummary(outcome.data, auth.user.activeFamilyId));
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
		hasPersonWriteAccess
	);
	if (permError) return permError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = parsePositiveIntId(params.id);
	if (personId === null) {
		return json({ code: 'VALIDATION_ERROR', message: 'Invalid person ID.' }, { status: 400 });
	}

	try {
		const outcome = await deletePerson(auth.token, personId);
		if (!outcome.applied) {
			return pendingApprovalResponse(outcome.changeRequest);
		}
		return new Response(null, { status: 204 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
