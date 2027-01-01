import { hasImportAccess, hasPersonWriteAccess } from '#lib/server/auth.js';
import type { SessionUser } from '#lib/types/api.js';

export function sanitizeRedirectPath(raw: FormDataEntryValue | null): string {
	if (typeof raw !== 'string') {
		return '/';
	}
	const trimmed = raw.trim();
	if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/login')) {
		return '/';
	}
	return trimmed;
}

function matchesRoute(pathname: string, prefix: string): boolean {
	return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Resolves a safe post-switch redirect target for the newly active user context.
 * Falls back to `/` when the previous page is restricted to another family context,
 * requires privileges the user does not hold in the target family, or references a
 * family-scoped entity token (such as `/people/[id]` or `/tree/[id]`).
 */
export function resolvePostSwitchRedirectPath(
	raw: FormDataEntryValue | null,
	targetUser: SessionUser | null
): string {
	const sanitized = sanitizeRedirectPath(raw);
	if (sanitized === '/' || !targetUser) {
		return '/';
	}

	const pathname = sanitized.split(/[?#]/, 1)[0];
	const isGlobalAdminContext = targetUser.globalAdmin && targetUser.activeFamilyId === null;
	const isAdmin =
		targetUser.globalAdmin || targetUser.role === 'ADMIN' || targetUser.role === 'FAMILY_ADMIN';
	const isFamilyAdminContext = isAdmin && targetUser.activeFamilyId !== null;

	// Global Administration only
	if (matchesRoute(pathname, '/settings/families')) {
		return isGlobalAdminContext ? sanitized : '/';
	}

	// Family Administration only (requires an active family context)
	if (matchesRoute(pathname, '/settings/import')) {
		return isFamilyAdminContext && hasImportAccess(targetUser) ? sanitized : '/';
	}

	if (matchesRoute(pathname, '/change-requests')) {
		return isFamilyAdminContext ? sanitized : '/';
	}

	// Admin-only settings & modules (Global Admin or Family Admin)
	if (
		matchesRoute(pathname, '/settings/users') ||
		matchesRoute(pathname, '/settings/additional-information') ||
		matchesRoute(pathname, '/admin/additional-information') ||
		matchesRoute(pathname, '/backup-restore')
	) {
		return isAdmin ? sanitized : '/';
	}

	// Person write access required
	if (matchesRoute(pathname, '/people/add')) {
		return hasPersonWriteAccess(targetUser) ? sanitized : '/';
	}

	// Family-scoped entity routes carry tokens bound to the previous family context
	if (matchesRoute(pathname, '/tree')) {
		return '/';
	}

	if (
		pathname.startsWith('/people/') &&
		!matchesRoute(pathname, '/people/search') &&
		!matchesRoute(pathname, '/people/add')
	) {
		return '/';
	}

	return sanitized;
}
