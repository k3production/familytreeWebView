import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import type { TranslationKey } from '#lib/i18n/messages.js';
import {
	ApiError,
	createAdditionalField,
	deleteAdditionalField,
	getAdditionalFields,
	updateAdditionalField
} from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import type {
	AdditionalFieldResponse,
	AdditionalFieldScope,
	AdditionalFieldType,
	CreateAdditionalFieldRequest,
	UpdateAdditionalFieldRequest
} from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';

const FIELD_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;
const VALID_FIELD_TYPES: ReadonlySet<AdditionalFieldType> = new Set(['STRING', 'NUMBER', 'DATE']);
const VALID_SCOPES: ReadonlySet<AdditionalFieldScope> = new Set(['GLOBAL', 'FAMILY']);

export interface ProjectedAdditionalField {
	id: number;
	name: string;
	displayName: string;
	fieldType: AdditionalFieldType;
	sensitive: boolean;
	scope: AdditionalFieldScope;
	familyId: number | null;
}

function projectField(field: AdditionalFieldResponse): ProjectedAdditionalField {
	return {
		id: field.id,
		name: field.name,
		displayName: field.displayName,
		fieldType: field.fieldType,
		sensitive: field.sensitive ?? true,
		scope: field.scope ?? (field.familyId != null ? 'FAMILY' : 'GLOBAL'),
		familyId: field.familyId ?? null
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

function parseOptionalBoolean(raw: string): boolean | undefined {
	const normalized = raw.toLowerCase();
	if (normalized === 'true') {
		return true;
	}
	if (normalized === 'false') {
		return false;
	}
	return undefined;
}

export const load: PageServerLoad = async ({
	locals,
	cookies
}): Promise<{
	fields: ProjectedAdditionalField[];
	errorKey: TranslationKey | null;
	isGlobalAdmin: boolean;
	activeFamilyId: number | null;
}> => {
	const token = requireAdminAccess(locals);
	const activeFamilyId = locals.user?.activeFamilyId ?? null;
	const isGlobalAdmin = (locals.user?.globalAdmin ?? false) && activeFamilyId === null;

	try {
		const fields = await getAdditionalFields(token);
		return {
			fields: Array.isArray(fields) ? fields.map(projectField) : [],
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
			fields: [],
			errorKey: 'additionalInfo.error.loadFailed',
			isGlobalAdmin,
			activeFamilyId
		};
	}
};

export const actions: Actions = {
	create: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);
		const activeFamilyId = locals.user?.activeFamilyId ?? null;
		const isGlobalAdmin = (locals.user?.globalAdmin ?? false) && activeFamilyId === null;

		const formData = await request.formData();
		const name = getFormString(formData, 'name');
		const displayName = getFormString(formData, 'displayName');
		const fieldTypeRaw = getFormString(formData, 'fieldType');
		const sensitiveRaw = getFormString(formData, 'sensitive');
		const scopeRaw = getFormString(formData, 'scope');

		const values = {
			name,
			displayName,
			fieldType: fieldTypeRaw,
			sensitive: sensitiveRaw,
			scope: scopeRaw
		};

		if (!name) {
			return fail(400, {
				action: 'create',
				errorKey: 'additionalInfo.error.nameRequired' satisfies TranslationKey,
				values
			});
		}

		if (name.length > 100 || !FIELD_NAME_PATTERN.test(name)) {
			return fail(400, {
				action: 'create',
				errorKey: 'additionalInfo.error.nameInvalid' satisfies TranslationKey,
				values
			});
		}

		if (!displayName) {
			return fail(400, {
				action: 'create',
				errorKey: 'additionalInfo.error.displayNameRequired' satisfies TranslationKey,
				values
			});
		}

		if (displayName.length > 255) {
			return fail(400, {
				action: 'create',
				errorKey: 'additionalInfo.error.displayNameTooLong' satisfies TranslationKey,
				values
			});
		}

		if (!VALID_FIELD_TYPES.has(fieldTypeRaw as AdditionalFieldType)) {
			return fail(400, {
				action: 'create',
				errorKey: 'additionalInfo.error.fieldTypeRequired' satisfies TranslationKey,
				values
			});
		}

		let scope: AdditionalFieldScope | undefined;
		if (!isGlobalAdmin) {
			if (scopeRaw === 'GLOBAL') {
				return fail(403, {
					action: 'create',
					errorKey: 'additionalInfo.error.forbidden' satisfies TranslationKey,
					values
				});
			}
			scope = 'FAMILY';
		} else if (scopeRaw !== '') {
			if (!VALID_SCOPES.has(scopeRaw as AdditionalFieldScope)) {
				return fail(400, {
					action: 'create',
					errorKey: 'additionalInfo.error.scopeInvalid' satisfies TranslationKey,
					values
				});
			}
			scope = scopeRaw as AdditionalFieldScope;
		}

		const sensitive = parseOptionalBoolean(sensitiveRaw);

		const payload: CreateAdditionalFieldRequest = {
			name,
			displayName,
			fieldType: fieldTypeRaw as AdditionalFieldType,
			...(sensitive !== undefined ? { sensitive } : {}),
			...(scope !== undefined ? { scope } : {})
		};

		try {
			await createAdditionalField(token, payload);
			return {
				action: 'create',
				successKey: 'additionalInfo.success.created' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'create',
						errorKey: 'additionalInfo.error.forbidden' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 409) {
					return fail(409, {
						action: 'create',
						errorKey: 'additionalInfo.error.duplicateName' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'create',
						errorKey: 'additionalInfo.error.createFailed' satisfies TranslationKey,
						values
					});
				}
			}

			return fail(500, {
				action: 'create',
				errorKey: 'additionalInfo.error.createFailed' satisfies TranslationKey,
				values
			});
		}
	},

	update: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);

		const formData = await request.formData();
		const id = parsePositiveId(formData.get('id'));
		const displayName = getFormString(formData, 'displayName');
		const sensitiveRaw = getFormString(formData, 'sensitive');

		const values = {
			id: id ?? 0,
			displayName,
			sensitive: sensitiveRaw
		};

		if (id === null) {
			return fail(400, {
				action: 'update',
				errorKey: 'additionalInfo.error.invalidId' satisfies TranslationKey,
				values
			});
		}

		if (!displayName) {
			return fail(400, {
				action: 'update',
				errorKey: 'additionalInfo.error.displayNameRequired' satisfies TranslationKey,
				values
			});
		}

		if (displayName.length > 255) {
			return fail(400, {
				action: 'update',
				errorKey: 'additionalInfo.error.displayNameTooLong' satisfies TranslationKey,
				values
			});
		}

		const sensitive = parseOptionalBoolean(sensitiveRaw);

		const payload: UpdateAdditionalFieldRequest = {
			displayName,
			...(sensitive !== undefined ? { sensitive } : {})
		};

		try {
			await updateAdditionalField(token, id, payload);
			return {
				action: 'update',
				successKey: 'additionalInfo.success.updated' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'update',
						errorKey: 'additionalInfo.error.forbidden' satisfies TranslationKey,
						values
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'update',
						errorKey: 'additionalInfo.error.notFound' satisfies TranslationKey,
						values
					});
				}
			}

			return fail(500, {
				action: 'update',
				errorKey: 'additionalInfo.error.updateFailed' satisfies TranslationKey,
				values
			});
		}
	},

	delete: async ({ request, locals, cookies }) => {
		const token = requireAdminAccess(locals);

		const formData = await request.formData();
		const id = parsePositiveId(formData.get('id'));

		if (id === null) {
			return fail(400, {
				action: 'delete',
				errorKey: 'additionalInfo.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			await deleteAdditionalField(token, id);
			return {
				action: 'delete',
				successKey: 'additionalInfo.success.deleted' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'delete',
						errorKey: 'additionalInfo.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'delete',
						errorKey: 'additionalInfo.error.notFound' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'delete',
				errorKey: 'additionalInfo.error.deleteFailed' satisfies TranslationKey
			});
		}
	}
};
