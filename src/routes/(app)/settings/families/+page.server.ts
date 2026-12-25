import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import type { TranslationKey } from '#lib/i18n/messages.js';
import {
	ApiError,
	createFamily,
	deleteFamily,
	getFamilies,
	switchFamily,
	updateFamily
} from '#lib/server/api.js';
import { clearAuthCookie, revokeToken, setAuthCookie } from '#lib/server/auth.js';
import type { CreateFamilyRequest, FamilyResponse, UpdateFamilyRequest } from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';

const DEFAULT_PAGE = 0;
const DEFAULT_SIZE = 20;
const MAX_SIZE = 100;
const DEFAULT_SORT = 'name,asc';

const ALLOWED_SORTS: ReadonlySet<string> = new Set([
	'id,asc',
	'id,desc',
	'name,asc',
	'name,desc',
	'createdAt,asc',
	'createdAt,desc',
	'updatedAt,asc',
	'updatedAt,desc'
]);

const MAX_NAME_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 1000;

export interface ProjectedFamily {
	id: number;
	name: string;
	description: string;
	createdAt: string;
	updatedAt: string;
}

export interface FamilyPagination {
	page: number;
	size: number;
	totalElements: number;
	totalPages: number;
	first: boolean;
	last: boolean;
	sort: string;
}

function projectFamily(family: FamilyResponse): ProjectedFamily {
	return {
		id: family.id,
		name: family.name,
		description: typeof family.description === 'string' ? family.description : '',
		createdAt: family.createdAt,
		updatedAt: family.updatedAt
	};
}

function requireAdminAccess(locals: App.Locals): string {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	if (
		!locals.user.globalAdmin &&
		locals.user.role !== 'ADMIN' &&
		locals.user.role !== 'FAMILY_ADMIN'
	) {
		error(403, 'Administrator access is required to view this page.');
	}

	return locals.token;
}

function handleUnauthorized(token: string, cookies: Cookies): never {
	revokeToken(token);
	clearAuthCookie(cookies);
	redirect(303, '/login');
}

function parsePageParam(raw: string | null): number {
	if (!raw) {
		return DEFAULT_PAGE;
	}
	const parsed = Number(raw);
	if (!Number.isInteger(parsed) || parsed < 0) {
		return DEFAULT_PAGE;
	}
	return parsed;
}

function parseSizeParam(raw: string | null): number {
	if (!raw) {
		return DEFAULT_SIZE;
	}
	const parsed = Number(raw);
	if (!Number.isInteger(parsed) || parsed < 1) {
		return DEFAULT_SIZE;
	}
	return Math.min(parsed, MAX_SIZE);
}

function parseSortParam(raw: string | null): string {
	if (!raw) {
		return DEFAULT_SORT;
	}
	const trimmed = raw.trim();
	return ALLOWED_SORTS.has(trimmed) ? trimmed : DEFAULT_SORT;
}

function getFormString(formData: FormData, key: string): string {
	const value = formData.get(key);
	return typeof value === 'string' ? value.trim() : '';
}

function parsePositiveId(raw: FormDataEntryValue | null): number | null {
	if (typeof raw !== 'string') {
		return null;
	}
	const parsed = Number(raw.trim());
	if (!Number.isInteger(parsed) || parsed <= 0) {
		return null;
	}
	return parsed;
}

export const load: PageServerLoad = async ({
	locals,
	cookies,
	url
}): Promise<{
	families: ProjectedFamily[];
	pagination: FamilyPagination;
	errorKey: TranslationKey | null;
	isGlobalAdmin: boolean;
	activeFamilyId: number | null;
}> => {
	const token = requireAdminAccess(locals);
	const isGlobalAdmin = locals.user?.globalAdmin ?? false;
	const activeFamilyId = locals.user?.activeFamilyId ?? null;

	const page = parsePageParam(url.searchParams.get('page'));
	const size = parseSizeParam(url.searchParams.get('size'));
	const sort = parseSortParam(url.searchParams.get('sort'));

	const fallbackPagination: FamilyPagination = {
		page,
		size,
		totalElements: 0,
		totalPages: 0,
		first: true,
		last: true,
		sort
	};

	try {
		const response = await getFamilies(token, { page, size, sort });
		const families = Array.isArray(response.content) ? response.content.map(projectFamily) : [];
		return {
			families,
			pagination: {
				page: Number.isInteger(response.number) ? response.number : page,
				size: Number.isInteger(response.size) ? response.size : size,
				totalElements: Number.isFinite(response.totalElements)
					? response.totalElements
					: families.length,
				totalPages: Number.isInteger(response.totalPages) ? response.totalPages : 1,
				first: Boolean(response.first),
				last: Boolean(response.last),
				sort
			},
			errorKey: null,
			isGlobalAdmin,
			activeFamilyId
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			handleUnauthorized(token, cookies);
		}
		if (err instanceof ApiError && err.status === 403) {
			error(403, 'Administrator access is required to view this page.');
		}
		return {
			families: [],
			pagination: fallbackPagination,
			errorKey: 'families.error.loadFailed',
			isGlobalAdmin,
			activeFamilyId
		};
	}
};

export const actions: Actions = {
	create: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);

		if (!locals.user?.globalAdmin) {
			return fail(403, {
				action: 'create',
				errorKey: 'families.error.forbidden' satisfies TranslationKey
			});
		}

		const formData = await request.formData();
		const name = getFormString(formData, 'name');
		const description = getFormString(formData, 'description');

		const values = { name, description };

		if (!name) {
			return fail(400, {
				action: 'create',
				errorKey: 'families.error.nameRequired' satisfies TranslationKey,
				values
			});
		}

		if (name.length > MAX_NAME_LENGTH) {
			return fail(400, {
				action: 'create',
				errorKey: 'families.error.nameTooLong' satisfies TranslationKey,
				values
			});
		}

		if (description.length > MAX_DESCRIPTION_LENGTH) {
			return fail(400, {
				action: 'create',
				errorKey: 'families.error.descriptionTooLong' satisfies TranslationKey,
				values
			});
		}

		const payload: CreateFamilyRequest = {
			name,
			...(description.length > 0 ? { description } : {})
		};

		try {
			await createFamily(token, payload);
			return {
				action: 'create',
				successKey: 'families.success.created' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'create',
						errorKey: 'families.error.forbidden' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 409) {
					return fail(409, {
						action: 'create',
						errorKey: 'families.error.duplicateName' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'create',
						errorKey: 'families.error.createFailed' satisfies TranslationKey,
						values
					});
				}
			}

			return fail(500, {
				action: 'create',
				errorKey: 'families.error.createFailed' satisfies TranslationKey,
				values
			});
		}
	},

	update: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);

		const formData = await request.formData();
		const id = parsePositiveId(formData.get('id'));
		const name = getFormString(formData, 'name');
		const description = getFormString(formData, 'description');

		const values = {
			id: id ?? 0,
			name,
			description
		};

		if (id === null) {
			return fail(400, {
				action: 'update',
				errorKey: 'families.error.invalidId' satisfies TranslationKey,
				values
			});
		}

		if (!name) {
			return fail(400, {
				action: 'update',
				errorKey: 'families.error.nameRequired' satisfies TranslationKey,
				values
			});
		}

		if (name.length > MAX_NAME_LENGTH) {
			return fail(400, {
				action: 'update',
				errorKey: 'families.error.nameTooLong' satisfies TranslationKey,
				values
			});
		}

		if (description.length > MAX_DESCRIPTION_LENGTH) {
			return fail(400, {
				action: 'update',
				errorKey: 'families.error.descriptionTooLong' satisfies TranslationKey,
				values
			});
		}

		const payload: UpdateFamilyRequest = {
			name,
			description
		};

		try {
			await updateFamily(token, id, payload);
			return {
				action: 'update',
				successKey: 'families.success.updated' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'update',
						errorKey: 'families.error.forbidden' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'update',
						errorKey: 'families.error.notFound' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 409) {
					return fail(409, {
						action: 'update',
						errorKey: 'families.error.duplicateName' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'update',
						errorKey: 'families.error.updateFailed' satisfies TranslationKey,
						values
					});
				}
			}

			return fail(500, {
				action: 'update',
				errorKey: 'families.error.updateFailed' satisfies TranslationKey,
				values
			});
		}
	},

	delete: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);

		if (!locals.user?.globalAdmin) {
			return fail(403, {
				action: 'delete',
				errorKey: 'families.error.forbidden' satisfies TranslationKey
			});
		}

		const formData = await request.formData();
		const id = parsePositiveId(formData.get('id'));

		if (id === null) {
			return fail(400, {
				action: 'delete',
				errorKey: 'families.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			await deleteFamily(token, id);

			if (locals.user.activeFamilyId === id) {
				try {
					const switched = await switchFamily(token, { familyId: null });
					if (switched.accessToken) {
						revokeToken(token);
						setAuthCookie(cookies, switched.accessToken, switched.expiresIn);
					}
				} catch {
					// Best-effort switch back to global context
				}
			}

			return {
				action: 'delete',
				successKey: 'families.success.deleted' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'delete',
						errorKey: 'families.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'delete',
						errorKey: 'families.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 409 || err.status === 400) {
					return fail(err.status, {
						action: 'delete',
						errorKey: 'families.error.notEmpty' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'delete',
				errorKey: 'families.error.deleteFailed' satisfies TranslationKey
			});
		}
	}
};
