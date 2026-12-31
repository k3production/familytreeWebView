import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import type { TranslationKey } from '#lib/i18n/messages.js';
import {
	ApiError,
	createUser,
	deleteUser,
	getFamilies,
	getPersonById,
	getUserById,
	getUsers,
	resetUserPassword,
	switchFamily,
	unlockUser,
	updateUser
} from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import { generateTemporaryPassword } from '#lib/server/password-generator.js';
import { decodePersonId, encodePersonId } from '#lib/server/person-id.js';
import type {
	CreateUserRequest,
	PersonResponse,
	UpdateUserRequest,
	UserResponse,
	UserRole
} from '#lib/types/api.js';
import type { Actions, PageServerLoad } from './$types';
import {
	EMAIL_PATTERN,
	fromApiControllerAccess,
	MAX_EMAIL_LENGTH,
	MAX_FULL_NAME_LENGTH,
	MAX_USERNAME_LENGTH,
	MIN_USERNAME_LENGTH,
	parseModuleAccessFromFormData,
	toApiControllerAccess,
	USERNAME_PATTERN,
	type ModuleAccessState
} from './user-access.js';

const DEFAULT_PAGE = 0;
const DEFAULT_SIZE = 20;
const MAX_SIZE = 100;
const DEFAULT_SORT = 'username,asc';

const ALLOWED_SORTS: ReadonlySet<string> = new Set([
	'id,asc',
	'id,desc',
	'username,asc',
	'username,desc',
	'fullName,asc',
	'fullName,desc',
	'createdAt,asc',
	'createdAt,desc',
	'updatedAt,asc',
	'updatedAt,desc'
]);

export interface ProjectedUser {
	id: number;
	username: string;
	fullName: string;
	email: string;
	globalAdmin: boolean;
	role: UserRole;
	enabled: boolean;
	locked: boolean;
	mustChangePassword: boolean;
	familyId: number | null;
	personToken: string | null;
	personName: string | null;
	controllerAccess: ModuleAccessState;
	membershipCount: number;
	canManage: boolean;
	updatedAt: string;
}

export interface UserPagination {
	page: number;
	size: number;
	totalElements: number;
	totalPages: number;
	first: boolean;
	last: boolean;
	sort: string;
}

export interface PrefilledPerson {
	token: string;
	fullName: string;
}

export interface SelectableFamily {
	id: number;
	name: string;
}

function requireAdminAccess(locals: App.Locals): {
	token: string;
	isGlobalAdminContext: boolean;
	activeFamilyId: number | null;
	username: string;
} {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	const isGlobalAdmin = locals.user.globalAdmin || locals.user.role === 'ADMIN';
	const isFamilyAdmin = locals.user.role === 'FAMILY_ADMIN';

	if (!isGlobalAdmin && !isFamilyAdmin) {
		error(403, 'Administrator access is required to view this page.');
	}

	const activeFamilyId = locals.user.activeFamilyId;
	// When a Global Admin switches into a family, they act as a Family Admin for that family.
	const isGlobalAdminContext = isGlobalAdmin && activeFamilyId === null;

	return {
		token: locals.token,
		isGlobalAdminContext,
		activeFamilyId,
		username: locals.user.username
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

function getFormString(formData: FormData, key: string): string {
	const value = formData.get(key);
	return typeof value === 'string' ? value.trim() : '';
}

function parsePositiveId(raw: FormDataEntryValue | null): number | null {
	if (typeof raw !== 'string') return null;
	const parsed = Number(raw.trim());
	return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseRole(raw: string): UserRole | null {
	if (raw === 'ADMIN' || raw === 'FAMILY_ADMIN' || raw === 'USER') {
		return raw;
	}
	return null;
}

function parseBoolean(raw: FormDataEntryValue | null, fallback = true): boolean {
	if (typeof raw !== 'string') return fallback;
	const normalized = raw.trim().toLowerCase();
	if (normalized === 'true' || normalized === '1' || normalized === 'on') return true;
	if (normalized === 'false' || normalized === '0' || normalized === 'off') return false;
	return fallback;
}

function mapConflictErrorKey(err: ApiError): TranslationKey {
	const detail = (err.problem?.detail || err.message || '').toLowerCase();
	if (detail.includes('person')) {
		return 'users.error.personAlreadyLinked';
	}
	if (detail.includes('email')) {
		return 'users.error.duplicateEmail';
	}
	if (detail.includes('username')) {
		return 'users.error.duplicateUsername';
	}
	return 'users.error.conflict';
}

function resolveUserFamilyAndPerson(
	user: UserResponse,
	activeFamilyId: number | null
): { familyId: number | null; personId: number | null } {
	if (activeFamilyId !== null) {
		if (typeof user.personId === 'number' && user.personId > 0) {
			return { familyId: activeFamilyId, personId: user.personId };
		}
		if (Array.isArray(user.memberships)) {
			const membership = user.memberships.find((m) => m.familyId === activeFamilyId);
			if (membership && typeof membership.personId === 'number' && membership.personId > 0) {
				return { familyId: activeFamilyId, personId: membership.personId };
			}
		}
		return { familyId: activeFamilyId, personId: null };
	}

	const firstMembership = Array.isArray(user.memberships) ? user.memberships[0] : undefined;
	const familyId = user.familyId ?? firstMembership?.familyId ?? null;
	const personId =
		(typeof user.personId === 'number' && user.personId > 0 ? user.personId : null) ??
		(firstMembership && typeof firstMembership.personId === 'number' && firstMembership.personId > 0
			? firstMembership.personId
			: null);
	return { familyId, personId };
}

async function fetchPersonInFamily(
	token: string,
	activeFamilyId: number | null,
	targetFamilyId: number,
	personId: number
): Promise<PersonResponse> {
	if (activeFamilyId === targetFamilyId) {
		return getPersonById(token, personId);
	}

	let scopedToken: string | null = null;
	try {
		const switched = await switchFamily(token, { familyId: targetFamilyId });
		if (!switched.accessToken) {
			throw new ApiError(502, 'Unable to scope family context');
		}
		scopedToken = switched.accessToken;
		return await getPersonById(scopedToken, personId);
	} finally {
		if (scopedToken) {
			revokeToken(scopedToken);
		}
	}
}

function projectUser(
	user: UserResponse,
	activeFamilyId: number | null,
	isGlobalAdminContext: boolean,
	personNameById: Map<number, string>
): ProjectedUser {
	const memberships = Array.isArray(user.memberships) ? user.memberships : [];
	const membershipCount = memberships.length;
	const isTargetGlobalAdmin = Boolean(user.globalAdmin || user.role === 'ADMIN');
	const { familyId, personId } = resolveUserFamilyAndPerson(user, activeFamilyId);

	let personToken: string | null = null;
	if (personId !== null && familyId !== null) {
		try {
			personToken = encodePersonId(personId, familyId);
		} catch {
			personToken = null;
		}
	}

	const canManage = isGlobalAdminContext || (!isTargetGlobalAdmin && membershipCount <= 1);

	return {
		id: user.id,
		username: user.username,
		fullName: user.fullName,
		email: typeof user.email === 'string' ? user.email : '',
		globalAdmin: isTargetGlobalAdmin,
		role: user.role,
		enabled: Boolean(user.enabled),
		locked: Boolean(user.locked),
		mustChangePassword: Boolean(user.mustChangePassword),
		familyId,
		personToken,
		personName: personId !== null ? (personNameById.get(personId) ?? null) : null,
		controllerAccess: fromApiControllerAccess(user.controllerAccess),
		membershipCount,
		canManage,
		updatedAt: user.updatedAt
	};
}

export const load: PageServerLoad = async ({
	locals,
	cookies,
	url
}): Promise<{
	users: ProjectedUser[];
	pagination: UserPagination;
	errorKey: TranslationKey | null;
	isGlobalAdminContext: boolean;
	activeFamilyId: number | null;
	families: SelectableFamily[];
	currentUsername: string;
	prefillAdd: boolean;
	prefilledPerson: PrefilledPerson | null;
}> => {
	const { token, isGlobalAdminContext, activeFamilyId, username } = requireAdminAccess(locals);

	const page = parsePageParam(url.searchParams.get('page'));
	const size = parseSizeParam(url.searchParams.get('size'));
	const sort = parseSortParam(url.searchParams.get('sort'));
	const prefillAdd = url.searchParams.get('new') === '1';
	const rawPersonToken = url.searchParams.get('personId');

	const fallbackPagination: UserPagination = {
		page,
		size,
		totalElements: 0,
		totalPages: 0,
		first: true,
		last: true,
		sort
	};

	let families: SelectableFamily[] = [];
	if (isGlobalAdminContext) {
		try {
			const familyPage = await getFamilies(token, { page: 0, size: 100, sort: 'name,asc' });
			families = Array.isArray(familyPage.content)
				? familyPage.content.map((f) => ({ id: f.id, name: f.name }))
				: [];
		} catch (err) {
			if (err instanceof ApiError && err.status === 401) {
				handleUnauthorized(token, cookies);
			}
			families = [];
		}
	}

	let prefilledPerson: PrefilledPerson | null = null;
	if (prefillAdd && rawPersonToken && activeFamilyId !== null) {
		const decodedId = decodePersonId(rawPersonToken, activeFamilyId);
		if (decodedId !== null) {
			try {
				const person = await getPersonById(token, decodedId);
				prefilledPerson = {
					token: encodePersonId(person.id, activeFamilyId),
					fullName: person.fullName
				};
			} catch (err) {
				if (err instanceof ApiError && err.status === 401) {
					handleUnauthorized(token, cookies);
				}
			}
		}
	}

	try {
		const response = await getUsers(token, {
			familyId: activeFamilyId,
			page,
			size,
			sort
		});
		const rawUsers = Array.isArray(response.content) ? response.content : [];

		const personNameById = new Map<number, string>();
		if (activeFamilyId !== null) {
			const uniquePersonIds = new Set<number>();
			for (const u of rawUsers) {
				const { personId } = resolveUserFamilyAndPerson(u, activeFamilyId);
				if (personId !== null) {
					uniquePersonIds.add(personId);
				}
			}

			if (uniquePersonIds.size > 0) {
				const results = await Promise.allSettled(
					Array.from(uniquePersonIds).map(async (pid) => {
						const person = await getPersonById(token, pid);
						return { id: pid, fullName: person.fullName };
					})
				);
				for (const item of results) {
					if (item.status === 'fulfilled') {
						personNameById.set(item.value.id, item.value.fullName);
					}
				}
			}
		}

		const users = rawUsers.map((u) =>
			projectUser(u, activeFamilyId, isGlobalAdminContext, personNameById)
		);

		return {
			users,
			pagination: {
				page: Number.isInteger(response.number) ? response.number : page,
				size: Number.isInteger(response.size) ? response.size : size,
				totalElements: Number.isFinite(response.totalElements)
					? response.totalElements
					: users.length,
				totalPages: Number.isInteger(response.totalPages) ? response.totalPages : 1,
				first: Boolean(response.first),
				last: Boolean(response.last),
				sort
			},
			errorKey: null,
			isGlobalAdminContext,
			activeFamilyId,
			families,
			currentUsername: username,
			prefillAdd,
			prefilledPerson
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) {
			handleUnauthorized(token, cookies);
		}
		if (err instanceof ApiError && err.status === 403) {
			error(403, 'Administrator access is required to view this page.');
		}
		return {
			users: [],
			pagination: fallbackPagination,
			errorKey: 'users.error.loadFailed',
			isGlobalAdminContext,
			activeFamilyId,
			families,
			currentUsername: username,
			prefillAdd,
			prefilledPerson
		};
	}
};

export const actions: Actions = {
	create: async ({ request, locals, cookies }) => {
		const { token, isGlobalAdminContext, activeFamilyId } = requireAdminAccess(locals);
		const formData = await request.formData();

		const username = getFormString(formData, 'username').toLowerCase();
		const submittedFullName = getFormString(formData, 'fullName');
		const email = getFormString(formData, 'email');
		const role = parseRole(getFormString(formData, 'role'));
		const enabled = parseBoolean(formData.get('enabled'), true);
		const personToken = getFormString(formData, 'personToken');
		const submittedFamilyId = parsePositiveId(formData.get('familyId'));

		if (
			!username ||
			username.length < MIN_USERNAME_LENGTH ||
			username.length > MAX_USERNAME_LENGTH ||
			!USERNAME_PATTERN.test(username)
		) {
			return fail(400, {
				action: 'create',
				errorKey: 'users.error.invalidUsername' satisfies TranslationKey
			});
		}

		if (email && (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))) {
			return fail(400, {
				action: 'create',
				errorKey: 'users.error.invalidEmail' satisfies TranslationKey
			});
		}

		if (!role) {
			return fail(400, {
				action: 'create',
				errorKey: 'users.error.invalidRole' satisfies TranslationKey
			});
		}

		if (role === 'ADMIN' && !isGlobalAdminContext) {
			return fail(403, {
				action: 'create',
				errorKey: 'users.error.forbidden' satisfies TranslationKey
			});
		}

		let resolvedFamilyId: number | undefined;
		let resolvedPersonId: number | undefined;
		let resolvedFullName = submittedFullName;

		if (role === 'ADMIN') {
			if (!resolvedFullName || resolvedFullName.length > MAX_FULL_NAME_LENGTH) {
				return fail(400, {
					action: 'create',
					errorKey: 'users.error.fullNameRequired' satisfies TranslationKey
				});
			}
		} else {
			const targetFamilyId = activeFamilyId ?? (isGlobalAdminContext ? submittedFamilyId : null);
			if (targetFamilyId === null) {
				return fail(400, {
					action: 'create',
					errorKey: 'users.error.familyRequiredForRole' satisfies TranslationKey
				});
			}

			const decoded = decodePersonId(personToken, targetFamilyId);
			if (decoded === null) {
				return fail(400, {
					action: 'create',
					errorKey: 'users.error.personRequired' satisfies TranslationKey
				});
			}

			try {
				const person = await fetchPersonInFamily(token, activeFamilyId, targetFamilyId, decoded);
				resolvedFullName = person.fullName.trim();
			} catch (err) {
				if (err instanceof ApiError && err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				return fail(404, {
					action: 'create',
					errorKey: 'users.error.personNotFound' satisfies TranslationKey
				});
			}

			resolvedFamilyId = targetFamilyId;
			resolvedPersonId = decoded;
		}

		const generatedPassword = generateTemporaryPassword();
		const payload: CreateUserRequest = {
			username,
			password: generatedPassword,
			fullName: resolvedFullName,
			role,
			enabled,
			...(email ? { email } : {}),
			...(role !== 'ADMIN' && resolvedFamilyId !== undefined ? { familyId: resolvedFamilyId } : {}),
			...(role !== 'ADMIN' && resolvedPersonId !== undefined ? { personId: resolvedPersonId } : {}),
			...(role === 'USER'
				? { controllerAccess: toApiControllerAccess(parseModuleAccessFromFormData(formData)) }
				: {})
		};

		try {
			const created = await createUser(token, payload);
			return {
				action: 'create',
				successKey: 'users.success.created' satisfies TranslationKey,
				generatedPassword,
				targetUsername: created.username
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'create',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'create',
						errorKey: 'users.error.personNotFound' satisfies TranslationKey
					});
				}
				if (err.status === 409) {
					return fail(409, {
						action: 'create',
						errorKey: mapConflictErrorKey(err)
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'create',
						errorKey: 'users.error.createFailed' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'create',
				errorKey: 'users.error.createFailed' satisfies TranslationKey
			});
		}
	},

	update: async ({ request, locals, cookies }) => {
		const { token, isGlobalAdminContext, activeFamilyId } = requireAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		const fullName = getFormString(formData, 'fullName');
		const email = getFormString(formData, 'email');
		const role = parseRole(getFormString(formData, 'role'));
		const enabled = parseBoolean(formData.get('enabled'), true);
		const personToken = getFormString(formData, 'personToken');
		const submittedFamilyId = parsePositiveId(formData.get('familyId'));

		if (id === null) {
			return fail(400, {
				action: 'update',
				errorKey: 'users.error.invalidId' satisfies TranslationKey
			});
		}

		if (!fullName || fullName.length > MAX_FULL_NAME_LENGTH) {
			return fail(400, {
				action: 'update',
				errorKey: 'users.error.fullNameRequired' satisfies TranslationKey
			});
		}

		if (email && (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))) {
			return fail(400, {
				action: 'update',
				errorKey: 'users.error.invalidEmail' satisfies TranslationKey
			});
		}

		if (!role) {
			return fail(400, {
				action: 'update',
				errorKey: 'users.error.invalidRole' satisfies TranslationKey
			});
		}

		if (role === 'ADMIN' && !isGlobalAdminContext) {
			return fail(403, {
				action: 'update',
				errorKey: 'users.error.forbidden' satisfies TranslationKey
			});
		}

		let resolvedFamilyId: number | undefined;
		let resolvedPersonId: number | undefined;
		if (role !== 'ADMIN') {
			const targetFamilyId = activeFamilyId ?? (isGlobalAdminContext ? submittedFamilyId : null);
			if (targetFamilyId === null) {
				return fail(400, {
					action: 'update',
					errorKey: 'users.error.familyRequiredForRole' satisfies TranslationKey
				});
			}

			const decoded = decodePersonId(personToken, targetFamilyId);
			if (decoded === null) {
				return fail(400, {
					action: 'update',
					errorKey: 'users.error.personRequired' satisfies TranslationKey
				});
			}
			resolvedFamilyId = targetFamilyId;
			resolvedPersonId = decoded;
		}

		const payload: UpdateUserRequest = {
			fullName,
			role,
			enabled,
			...(email ? { email } : {}),
			...(role !== 'ADMIN' && resolvedFamilyId !== undefined ? { familyId: resolvedFamilyId } : {}),
			...(role !== 'ADMIN' && resolvedPersonId !== undefined ? { personId: resolvedPersonId } : {}),
			...(role === 'USER'
				? { controllerAccess: toApiControllerAccess(parseModuleAccessFromFormData(formData)) }
				: {})
		};

		try {
			await updateUser(token, id, payload);
			return {
				action: 'update',
				successKey: 'users.success.updated' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'update',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'update',
						errorKey: 'users.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 409) {
					return fail(409, {
						action: 'update',
						errorKey: mapConflictErrorKey(err)
					});
				}
				if (err.status === 400) {
					const detail = (err.problem?.detail || '').toLowerCase();
					return fail(400, {
						action: 'update',
						errorKey: (detail.includes('last') && detail.includes('admin')
							? 'users.error.lastAdminGuard'
							: 'users.error.updateFailed') satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'update',
				errorKey: 'users.error.updateFailed' satisfies TranslationKey
			});
		}
	},

	toggleEnabled: async ({ request, locals, cookies }) => {
		const { token, activeFamilyId } = requireAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		const enabled = parseBoolean(formData.get('enabled'), false);

		if (id === null) {
			return fail(400, {
				action: 'toggleEnabled',
				errorKey: 'users.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			const current = await getUserById(token, id);
			const isTargetAdmin = Boolean(current.globalAdmin || current.role === 'ADMIN');
			const { familyId: targetFamilyId, personId: linkedPersonId } = resolveUserFamilyAndPerson(
				current,
				activeFamilyId
			);

			const payload: UpdateUserRequest = {
				fullName: current.fullName,
				role: current.role,
				enabled,
				...(current.email ? { email: current.email } : {}),
				...(!isTargetAdmin && targetFamilyId !== null ? { familyId: targetFamilyId } : {}),
				...(!isTargetAdmin && linkedPersonId !== null ? { personId: linkedPersonId } : {}),
				...(current.role === 'USER'
					? {
							controllerAccess: toApiControllerAccess(
								fromApiControllerAccess(current.controllerAccess)
							)
						}
					: {})
			};

			await updateUser(token, id, payload);
			return {
				action: 'toggleEnabled',
				successKey: (enabled
					? 'users.success.enabled'
					: 'users.success.disabled') satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'toggleEnabled',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'toggleEnabled',
						errorKey: 'users.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'toggleEnabled',
						errorKey: 'users.error.lastAdminGuard' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'toggleEnabled',
				errorKey: 'users.error.updateFailed' satisfies TranslationKey
			});
		}
	},

	resetPassword: async ({ request, locals, cookies }) => {
		const { token } = requireAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		if (id === null) {
			return fail(400, {
				action: 'resetPassword',
				errorKey: 'users.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			const target = await getUserById(token, id);
			const generatedPassword = generateTemporaryPassword();
			await resetUserPassword(token, id, { password: generatedPassword });
			return {
				action: 'resetPassword',
				successKey: 'users.success.passwordReset' satisfies TranslationKey,
				generatedPassword,
				targetUsername: target.username
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'resetPassword',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'resetPassword',
						errorKey: 'users.error.notFound' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'resetPassword',
				errorKey: 'users.error.resetPasswordFailed' satisfies TranslationKey
			});
		}
	},

	unlock: async ({ request, locals, cookies }) => {
		const { token } = requireAdminAccess(locals);
		const formData = await request.formData();

		const id = parsePositiveId(formData.get('id'));
		if (id === null) {
			return fail(400, {
				action: 'unlock',
				errorKey: 'users.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			await unlockUser(token, id);
			return {
				action: 'unlock',
				successKey: 'users.success.unlocked' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'unlock',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'unlock',
						errorKey: 'users.error.notFound' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'unlock',
				errorKey: 'users.error.unlockFailed' satisfies TranslationKey
			});
		}
	},

	delete: async ({ request, locals, cookies }) => {
		const { token, isGlobalAdminContext } = requireAdminAccess(locals);

		if (!isGlobalAdminContext) {
			return fail(403, {
				action: 'delete',
				errorKey: 'users.error.forbidden' satisfies TranslationKey
			});
		}

		const formData = await request.formData();
		const id = parsePositiveId(formData.get('id'));

		if (id === null) {
			return fail(400, {
				action: 'delete',
				errorKey: 'users.error.invalidId' satisfies TranslationKey
			});
		}

		try {
			await deleteUser(token, id);
			return {
				action: 'delete',
				successKey: 'users.success.deleted' satisfies TranslationKey
			};
		} catch (err) {
			if (err instanceof ApiError) {
				if (err.status === 401) {
					handleUnauthorized(token, cookies);
				}
				if (err.status === 403) {
					return fail(403, {
						action: 'delete',
						errorKey: 'users.error.forbidden' satisfies TranslationKey
					});
				}
				if (err.status === 404) {
					return fail(404, {
						action: 'delete',
						errorKey: 'users.error.notFound' satisfies TranslationKey
					});
				}
				if (err.status === 400) {
					return fail(400, {
						action: 'delete',
						errorKey: 'users.error.lastAdminGuard' satisfies TranslationKey
					});
				}
			}

			return fail(500, {
				action: 'delete',
				errorKey: 'users.error.deleteFailed' satisfies TranslationKey
			});
		}
	}
};
