import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import type { TranslationKey } from '#lib/i18n/messages.js';
import {
	ApiError,
	approveChangeRequest,
	cancelChangeRequest,
	getChangeRequests,
	getPersonById,
	rejectChangeRequest
} from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import type {
	ChangeRequestResponse,
	ChangeRequestStatus,
	ChangeRequestType
} from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';
import {
	extractPayloadEntries,
	isChangeRequestStatus,
	isChangeRequestType,
	MAX_REVIEW_COMMENT_LENGTH,
	type PayloadDisplayEntry
} from './change-request-helpers.js';

const DEFAULT_PAGE = 0;
const DEFAULT_SIZE = 20;
const MAX_SIZE = 100;
const DEFAULT_SORT = 'createdAt,desc';

const ALLOWED_SORTS: ReadonlySet<string> = new Set([
	'createdAt,desc',
	'createdAt,asc',
	'reviewedAt,desc',
	'reviewedAt,asc'
]);

export interface ProjectedChangeRequest {
	id: number;
	requestType: ChangeRequestType;
	status: ChangeRequestStatus;
	targetPersonName: string | null;
	secondaryPersonName: string | null;
	payloadEntries: PayloadDisplayEntry[];
	hasStagedPhoto: boolean;
	requestedByUsername: string;
	reviewedByUsername: string | null;
	reviewComment: string | null;
	createdAt: string;
	reviewedAt: string | null;
}

export interface ChangeRequestPagination {
	page: number;
	size: number;
	totalElements: number;
	totalPages: number;
	first: boolean;
	last: boolean;
	sort: string;
}

export interface ChangeRequestFilters {
	status: ChangeRequestStatus | 'ALL';
	type: ChangeRequestType | 'ALL';
}

function requireFamilyAdminAccess(locals: App.Locals): {
	token: string;
	activeFamilyId: number;
} {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	const isAdmin =
		locals.user.globalAdmin || locals.user.role === 'ADMIN' || locals.user.role === 'FAMILY_ADMIN';
	if (!isAdmin || locals.user.activeFamilyId === null) {
		error(403, 'Family administrator access within an active family is required.');
	}

	return {
		token: locals.token,
		activeFamilyId: locals.user.activeFamilyId
	};
}

function handleUnauthorized(token: string, cookies: Cookies): never {
	revokeToken(token);
	clearAuthCookie(cookies);
	redirect(303, '/login');
}

function parsePageParam(raw: string | null): number {
	if (!raw) return DEFAULT_PAGE;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_PAGE;
}

function parseSizeParam(raw: string | null): number {
	if (!raw) return DEFAULT_SIZE;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, MAX_SIZE) : DEFAULT_SIZE;
}

function parseSortParam(raw: string | null): string {
	if (!raw) return DEFAULT_SORT;
	const trimmed = raw.trim();
	return ALLOWED_SORTS.has(trimmed) ? trimmed : DEFAULT_SORT;
}

function parsePositiveId(raw: FormDataEntryValue | null): number | null {
	if (typeof raw !== 'string') return null;
	const parsed = Number(raw.trim());
	return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function projectChangeRequest(
	item: ChangeRequestResponse,
	personNameById: Map<number, string>
): ProjectedChangeRequest {
	return {
		id: item.id,
		requestType: item.requestType,
		status: item.status,
		targetPersonName:
			typeof item.targetPersonId === 'number'
				? (personNameById.get(item.targetPersonId) ?? null)
				: null,
		secondaryPersonName:
			typeof item.secondaryPersonId === 'number'
				? (personNameById.get(item.secondaryPersonId) ?? null)
				: null,
		payloadEntries: extractPayloadEntries(item.payload),
		hasStagedPhoto:
			item.requestType === 'PHOTO_UPLOAD' &&
			item.status === 'PENDING' &&
			Boolean(item.stagedPhotoUrl || item.requestType === 'PHOTO_UPLOAD'),
		requestedByUsername: item.requestedByUsername ?? '-',
		reviewedByUsername: item.reviewedByUsername ?? null,
		reviewComment: item.reviewComment ?? null,
		createdAt: item.createdAt,
		reviewedAt: item.reviewedAt ?? null
	};
}

export const load: PageServerLoad = async ({
	locals,
	cookies,
	url
}): Promise<{
	requests: ProjectedChangeRequest[];
	pagination: ChangeRequestPagination;
	filters: ChangeRequestFilters;
	errorKey: TranslationKey | null;
}> => {
	const { token } = requireFamilyAdminAccess(locals);

	const rawStatus = url.searchParams.get('status')?.trim().toUpperCase() ?? null;
	const statusFilter: ChangeRequestStatus | 'ALL' =
		rawStatus === 'ALL'
			? 'ALL'
			: rawStatus && isChangeRequestStatus(rawStatus)
				? rawStatus
				: 'PENDING';

	const rawType = url.searchParams.get('type')?.trim().toUpperCase() ?? null;
	const typeFilter: ChangeRequestType | 'ALL' =
		rawType && isChangeRequestType(rawType) ? rawType : 'ALL';

	const page = parsePageParam(url.searchParams.get('page'));
	const size = parseSizeParam(url.searchParams.get('size'));
	const sort = parseSortParam(url.searchParams.get('sort'));

	const filters: ChangeRequestFilters = {
		status: statusFilter,
		type: typeFilter
	};

	const fallbackPagination: ChangeRequestPagination = {
		page,
		size,
		totalElements: 0,
		totalPages: 0,
		first: true,
		last: true,
		sort
	};

	try {
		const response = await getChangeRequests(token, {
			...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
			...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
			page,
			size,
			sort
		});

		const rawItems = Array.isArray(response.content) ? response.content : [];

		const uniquePersonIds = new Set<number>();
		for (const item of rawItems) {
			if (typeof item.targetPersonId === 'number' && item.targetPersonId > 0) {
				uniquePersonIds.add(item.targetPersonId);
			}
			if (typeof item.secondaryPersonId === 'number' && item.secondaryPersonId > 0) {
				uniquePersonIds.add(item.secondaryPersonId);
			}
		}

		const personNameById = new Map<number, string>();
		if (uniquePersonIds.size > 0) {
			const settled = await Promise.allSettled(
				Array.from(uniquePersonIds).map(async (pid) => {
					const person = await getPersonById(token, pid);
					return { id: pid, fullName: person.fullName };
				})
			);
			for (const entry of settled) {
				if (entry.status === 'fulfilled') {
					personNameById.set(entry.value.id, entry.value.fullName);
				}
			}
		}

		const requests = rawItems.map((item) => projectChangeRequest(item, personNameById));

		return {
			requests,
			pagination: {
				page: Number.isInteger(response.number) ? response.number : page,
				size: Number.isInteger(response.size) ? response.size : size,
				totalElements: Number.isFinite(response.totalElements)
					? response.totalElements
					: requests.length,
				totalPages: Number.isInteger(response.totalPages) ? response.totalPages : 1,
				first: Boolean(response.first),
				last: Boolean(response.last),
				sort
			},
			filters,
			errorKey: null
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			handleUnauthorized(token, cookies);
		}
		if (err instanceof ApiError && err.status === 403) {
			error(403, 'Family administrator access is required to view change requests.');
		}
		return {
			requests: [],
			pagination: fallbackPagination,
			filters,
			errorKey: 'changeRequests.error.loadFailed'
		};
	}
};

export const actions: Actions = {
	approve: async ({ request, locals, cookies }) => {
		const { token } = requireFamilyAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		const commentRaw = formData.get('comment');
		const comment = typeof commentRaw === 'string' ? commentRaw.trim() : '';

		if (id === null) {
			return fail(400, {
				action: 'approve',
				errorKey: 'changeRequests.error.invalidId' satisfies TranslationKey
			});
		}

		if (comment.length > MAX_REVIEW_COMMENT_LENGTH) {
			return fail(400, {
				action: 'approve',
				errorKey: 'changeRequests.error.commentTooLong' satisfies TranslationKey
			});
		}

		try {
			await approveChangeRequest(token, id, comment ? { comment } : {});
			return {
				action: 'approve',
				successKey: 'changeRequests.success.approved' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'approve',
						errorKey: 'changeRequests.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'approve',
						errorKey: 'changeRequests.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 400 || err.status === 409) {
					return fail(err.status, {
						action: 'approve',
						errorKey: 'changeRequests.error.alreadyReviewed' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'approve',
				errorKey: 'changeRequests.error.approveFailed' satisfies TranslationKey
			});
		}
	},

	reject: async ({ request, locals, cookies }) => {
		const { token } = requireFamilyAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		const commentRaw = formData.get('comment');
		const comment = typeof commentRaw === 'string' ? commentRaw.trim() : '';

		if (id === null) {
			return fail(400, {
				action: 'reject',
				errorKey: 'changeRequests.error.invalidId' satisfies TranslationKey
			});
		}

		if (comment.length > MAX_REVIEW_COMMENT_LENGTH) {
			return fail(400, {
				action: 'reject',
				errorKey: 'changeRequests.error.commentTooLong' satisfies TranslationKey
			});
		}

		try {
			await rejectChangeRequest(token, id, comment ? { comment } : {});
			return {
				action: 'reject',
				successKey: 'changeRequests.success.rejected' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'reject',
						errorKey: 'changeRequests.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'reject',
						errorKey: 'changeRequests.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 400 || err.status === 409) {
					return fail(err.status, {
						action: 'reject',
						errorKey: 'changeRequests.error.alreadyReviewed' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'reject',
				errorKey: 'changeRequests.error.rejectFailed' satisfies TranslationKey
			});
		}
	},

	cancel: async ({ request, locals, cookies }) => {
		const { token } = requireFamilyAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		if (id === null) {
			return fail(400, {
				action: 'cancel',
				errorKey: 'changeRequests.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			await cancelChangeRequest(token, id);
			return {
				action: 'cancel',
				successKey: 'changeRequests.success.cancelled' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'cancel',
						errorKey: 'changeRequests.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'cancel',
						errorKey: 'changeRequests.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 400 || err.status === 409) {
					return fail(err.status, {
						action: 'cancel',
						errorKey: 'changeRequests.error.alreadyReviewed' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'cancel',
				errorKey: 'changeRequests.error.cancelFailed' satisfies TranslationKey
			});
		}
	}
};
