import { json } from '@sveltejs/kit';
import { createPerson } from '#lib/server/api.js';
import { hasPersonWriteAccess } from '#lib/server/auth.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	projectPersonSummary,
	requireActiveFamilyBff,
	requireAuthBff,
	requireWriteAccessBff
} from '#lib/server/bff.js';
import type { CreatePersonRequest, PersonSex, PiiVisibility } from '#lib/types/api.js';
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

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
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

	const payload: CreatePersonRequest = {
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
		const created = await createPerson(auth.token, payload);
		return json(projectPersonSummary(created, auth.user.activeFamilyId), { status: 201 });
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
