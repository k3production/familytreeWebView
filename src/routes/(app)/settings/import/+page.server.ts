import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import {
	ApiError,
	getCurrentUser,
	importFamTree,
	type FamTreeImportFiles
} from '#lib/server/api.js';
import { clearAuthCookie, hasImportAccess, revokeToken } from '#lib/server/auth.js';
import type { ImportResultResponse } from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';
import {
	DEFAULT_IMPORT_TYPE,
	isSupportedImportType,
	type ImportTypeId,
	type ProjectedImportResult
} from './importTypes.js';

const BINARY_MIME_PREFIXES = ['image/', 'audio/', 'video/'];
const DISALLOWED_MIME_TYPES = new Set([
	'application/pdf',
	'application/zip',
	'application/gzip',
	'application/x-7z-compressed',
	'application/x-rar-compressed',
	'application/x-msdownload',
	'application/x-executable'
]);
const TEXT_INSPECTION_BYTES = 4096;

function projectImportResult(response: ImportResultResponse): ProjectedImportResult {
	return {
		source: typeof response.source === 'string' ? response.source : 'FAMTREE',
		personsImported: Number.isFinite(response.personsImported) ? response.personsImported : 0,
		parentChildRelationshipsImported: Number.isFinite(response.parentChildRelationshipsImported)
			? response.parentChildRelationshipsImported
			: 0,
		partnershipsImported: Number.isFinite(response.partnershipsImported)
			? response.partnershipsImported
			: 0,
		additionalFieldDefinitionsCreated: Number.isFinite(response.additionalFieldDefinitionsCreated)
			? response.additionalFieldDefinitionsCreated
			: 0,
		additionalFieldValuesImported: Number.isFinite(response.additionalFieldValuesImported)
			? response.additionalFieldValuesImported
			: 0,
		warnings: Array.isArray(response.warnings)
			? response.warnings.filter((item): item is string => typeof item === 'string').slice(0, 100)
			: []
	};
}

async function requireImportAccess(locals: App.Locals, cookies: Cookies): Promise<string> {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	if (hasImportAccess(locals.user)) {
		return locals.token;
	}

	try {
		const currentUser = await getCurrentUser(locals.token);
		if (hasImportAccess(locals.user, currentUser.controllerAccess)) {
			return locals.token;
		}
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			revokeToken(locals.token);
			clearAuthCookie(cookies);
			redirect(303, '/login');
		}
	}

	error(403, 'Import access is required to view this page.');
}

function getUploadedFile(formData: FormData, key: string): File | null {
	const entry = formData.get(key);
	if (!(entry instanceof File) || entry.size <= 0 || !entry.name.trim()) {
		return null;
	}
	return entry;
}

async function isValidTextFile(
	file: File,
	expectedExtension: '.gen' | '.dat' | '.nam'
): Promise<boolean> {
	if (!file.name.toLowerCase().endsWith(expectedExtension)) {
		return false;
	}

	if (file.size <= 0) {
		return false;
	}

	const mimeType = file.type.trim().toLowerCase();
	if (mimeType) {
		if (
			BINARY_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix)) ||
			DISALLOWED_MIME_TYPES.has(mimeType)
		) {
			return false;
		}
	}

	const sampleBuffer = await file.slice(0, TEXT_INSPECTION_BYTES).arrayBuffer();
	const bytes = new Uint8Array(sampleBuffer);
	for (const byte of bytes) {
		if (byte === 0) {
			return false;
		}
	}

	return true;
}

export const load: PageServerLoad = async ({
	locals,
	cookies
}): Promise<{
	isGlobalAdmin: boolean;
	activeFamilyId: number | null;
	defaultImportType: typeof DEFAULT_IMPORT_TYPE;
}> => {
	await requireImportAccess(locals, cookies);

	return {
		isGlobalAdmin: locals.user?.globalAdmin ?? false,
		activeFamilyId: locals.user?.activeFamilyId ?? null,
		defaultImportType: DEFAULT_IMPORT_TYPE
	};
};

type FamTreeValidationResult =
	| { valid: true; files: FamTreeImportFiles }
	| {
			valid: false;
			errorKey:
				| 'import.error.allFilesRequired'
				| 'import.error.invalidGenFile'
				| 'import.error.invalidDatFile'
				| 'import.error.invalidNamFile';
	  };

async function validateFamTreeFiles(formData: FormData): Promise<FamTreeValidationResult> {
	const genFile = getUploadedFile(formData, 'genFile');
	const datFile = getUploadedFile(formData, 'datFile');
	const namFile = getUploadedFile(formData, 'namFile');

	if (!genFile || !datFile || !namFile) {
		return { valid: false, errorKey: 'import.error.allFilesRequired' };
	}

	if (!(await isValidTextFile(genFile, '.gen'))) {
		return { valid: false, errorKey: 'import.error.invalidGenFile' };
	}

	if (!(await isValidTextFile(datFile, '.dat'))) {
		return { valid: false, errorKey: 'import.error.invalidDatFile' };
	}

	if (!(await isValidTextFile(namFile, '.nam'))) {
		return { valid: false, errorKey: 'import.error.invalidNamFile' };
	}

	return { valid: true, files: { genFile, datFile, namFile } };
}

function handleImportApiError(err: unknown, token: string, cookies: Cookies) {
	if (!(err instanceof ApiError)) {
		return fail(500, {
			success: false as const,
			errorKey: 'import.error.failed' as const,
			backendMessage: null
		});
	}

	if (err.status === 401) {
		revokeToken(token);
		clearAuthCookie(cookies);
		redirect(303, '/login');
	}

	if (err.status === 403) {
		return fail(403, {
			success: false as const,
			errorKey: 'import.error.forbidden' as const,
			backendMessage: null
		});
	}

	if (err.status === 400 || err.status === 409 || err.status === 422) {
		const rawDetail = err.problem?.detail;
		const detail =
			typeof rawDetail === 'string' && rawDetail.trim().length > 0 ? rawDetail.trim() : null;
		return fail(err.status, {
			success: false as const,
			errorKey: 'import.error.badRequest' as const,
			backendMessage: detail
		});
	}

	return fail(500, {
		success: false as const,
		errorKey: 'import.error.failed' as const,
		backendMessage: null
	});
}

async function executeFamTreeImport(formData: FormData, token: string, cookies: Cookies) {
	const validation = await validateFamTreeFiles(formData);
	if (!validation.valid) {
		return fail(400, {
			success: false as const,
			errorKey: validation.errorKey,
			backendMessage: null
		});
	}

	try {
		const response = await importFamTree(token, validation.files);
		return {
			success: true as const,
			importType: 'famtree' as const,
			result: projectImportResult(response)
		};
	} catch (err) {
		return handleImportApiError(err, token, cookies);
	}
}

const IMPORT_HANDLERS: Record<
	ImportTypeId,
	(formData: FormData, token: string, cookies: Cookies) => ReturnType<typeof executeFamTreeImport>
> = {
	famtree: executeFamTreeImport
};

export const actions: Actions = {
	default: async ({ request, locals, cookies }) => {
		const token = await requireImportAccess(locals, cookies);

		if (locals.user?.activeFamilyId == null) {
			return fail(400, {
				success: false as const,
				errorKey: 'import.error.familyRequired' as const,
				backendMessage: null
			});
		}

		const formData = await request.formData();
		const importTypeEntry = formData.get('importType');
		const importType =
			typeof importTypeEntry === 'string' ? importTypeEntry.trim().toLowerCase() : '';

		if (!isSupportedImportType(importType)) {
			return fail(400, {
				success: false as const,
				errorKey: 'import.error.unsupportedType' as const,
				backendMessage: null
			});
		}

		return IMPORT_HANDLERS[importType](formData, token, cookies);
	}
};
