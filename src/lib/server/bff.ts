import { json, type Cookies } from '@sveltejs/kit';
import { ApiError, getCurrentUser } from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import { encodePersonId } from '#lib/server/person-id.js';
import type { ChangeRequestResponse, PersonResponse, SessionUser } from '#lib/types/api.js';
import type { BffErrorPayload, ProjectedPersonSummary } from '#lib/types/people.js';

export type WriteAccessChecker = (
	user: SessionUser | null | undefined,
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
) => boolean;

export function pendingApprovalResponse(changeRequest: ChangeRequestResponse): Response {
	return json(
		{
			pendingApproval: true,
			changeRequestId: changeRequest.id,
			requestType: changeRequest.requestType
		},
		{ status: 202 }
	);
}

export function assertSameOrigin(request: Request, url: URL): Response | null {
	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) {
		const payload: BffErrorPayload = {
			code: 'FORBIDDEN_ORIGIN',
			message: 'Cross-origin request rejected.'
		};
		return json(payload, { status: 403 });
	}

	const fetchSite = request.headers.get('sec-fetch-site');
	if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
		const payload: BffErrorPayload = {
			code: 'FORBIDDEN_ORIGIN',
			message: 'Cross-site request rejected.'
		};
		return json(payload, { status: 403 });
	}

	return null;
}

export function requireAuthBff(
	locals: App.Locals
): { ok: true; token: string; user: SessionUser } | { ok: false; response: Response } {
	if (!locals.user || !locals.token) {
		const payload: BffErrorPayload = {
			code: 'UNAUTHORIZED',
			message: 'Authentication required.'
		};
		return { ok: false, response: json(payload, { status: 401 }) };
	}

	return { ok: true, token: locals.token, user: locals.user };
}

export function requireActiveFamilyBff(user: SessionUser): Response | null {
	if (user.activeFamilyId == null) {
		const payload: BffErrorPayload = {
			code: 'FAMILY_REQUIRED',
			message: 'An active family must be selected first.'
		};
		return json(payload, { status: 400 });
	}
	return null;
}

export async function requireWriteAccessBff(
	user: SessionUser,
	token: string,
	cookies: Cookies,
	checker: WriteAccessChecker
): Promise<Response | null> {
	if (checker(user)) {
		return null;
	}

	try {
		const currentUser = await getCurrentUser(token);
		if (checker(user, currentUser.controllerAccess)) {
			return null;
		}
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			revokeToken(token);
			clearAuthCookie(cookies);
			const payload: BffErrorPayload = {
				code: 'UNAUTHORIZED',
				message: 'Session expired.'
			};
			return json(payload, { status: 401 });
		}
	}

	const payload: BffErrorPayload = {
		code: 'FORBIDDEN',
		message: 'You do not have permission to perform this action.'
	};
	return json(payload, { status: 403 });
}

export function parsePositiveIntId(raw: string | undefined): number | null {
	if (!raw) {
		return null;
	}
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) {
		return null;
	}
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function extractFieldErrors(problem: ApiError['problem']): Record<string, string> | undefined {
	const raw = problem?.fieldErrors ?? problem?.errors;
	if (!raw || typeof raw !== 'object') {
		return undefined;
	}
	const result: Record<string, string> = {};
	for (const [key, value] of Object.entries(raw)) {
		if (typeof value === 'string' && value.trim()) {
			result[key] = value.trim();
		}
	}
	return Object.keys(result).length > 0 ? result : undefined;
}

export function mapApiErrorToBffResponse(err: unknown, token: string, cookies: Cookies): Response {
	if (err instanceof ApiError) {
		if (err.status === 401) {
			revokeToken(token);
			clearAuthCookie(cookies);
			const payload: BffErrorPayload = {
				code: 'UNAUTHORIZED',
				message: 'Session expired.'
			};
			return json(payload, { status: 401 });
		}

		if (err.status === 403) {
			const payload: BffErrorPayload = {
				code: 'FORBIDDEN',
				message: err.problem?.detail || 'You do not have permission to perform this action.'
			};
			return json(payload, { status: 403 });
		}

		if (err.status === 400 || err.status === 422) {
			const fieldErrors = extractFieldErrors(err.problem);
			const payload: BffErrorPayload = {
				code: 'VALIDATION_ERROR',
				message: err.problem?.detail || err.problem?.title || 'Validation failed.',
				...(fieldErrors ? { fieldErrors } : {})
			};
			return json(payload, { status: 400 });
		}

		if (err.status === 409) {
			const payload: BffErrorPayload = {
				code: 'CONFLICT',
				message: err.problem?.detail || err.problem?.title || 'A conflicting record already exists.'
			};
			return json(payload, { status: 409 });
		}

		if (err.status === 404) {
			const payload: BffErrorPayload = {
				code: 'NOT_FOUND',
				message: err.problem?.detail || 'The requested record was not found.'
			};
			return json(payload, { status: 404 });
		}

		const payload: BffErrorPayload = {
			code: 'SERVER_ERROR',
			message: 'The server encountered an error. Please try again.'
		};
		return json(payload, { status: err.status >= 500 ? err.status : 500 });
	}

	const payload: BffErrorPayload = {
		code: 'NETWORK_ERROR',
		message: 'Unable to reach the server. Please try again.'
	};
	return json(payload, { status: 503 });
}

export function projectPersonSummary(
	person: PersonResponse,
	familyId?: number | null
): ProjectedPersonSummary {
	return {
		id: person.id,
		urlId: encodePersonId(person.id, familyId),
		fullName: person.fullName,
		dateOfBirth: typeof person.dateOfBirth === 'string' ? person.dateOfBirth : null,
		sex: person.sex === 'M' || person.sex === 'F' ? person.sex : null,
		alias: typeof person.alias === 'string' ? person.alias : null
	};
}
