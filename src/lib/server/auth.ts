import { createHash } from 'node:crypto';
import { dev } from '$app/env';
import type { Cookies } from '@sveltejs/kit';
import type { SessionUser, UserRole } from '#lib/types/api.js';

export const ACCESS_TOKEN_COOKIE = dev ? 'access_token' : '__Host-access_token';
export const REFRESH_TOKEN_COOKIE = dev ? 'refresh_token' : '__Host-refresh_token';
export const PENDING_AUTH_TOKEN_COOKIE = dev ? 'pending_auth_token' : '__Secure-pending_auth_token';

const FALLBACK_REVOCATION_TTL_SECONDS = 24 * 60 * 60;
const PENDING_AUTH_MAX_AGE_SECONDS = 10 * 60;
const revokedTokenExpiries = new Map<string, number>();

function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

function pruneRevokedTokens(nowSeconds: number): void {
	for (const [tokenHash, exp] of revokedTokenExpiries) {
		if (exp <= nowSeconds) {
			revokedTokenExpiries.delete(tokenHash);
		}
	}
}

export function isTokenRevoked(token: string): boolean {
	const nowSeconds = Math.floor(Date.now() / 1000);
	pruneRevokedTokens(nowSeconds);
	const exp = revokedTokenExpiries.get(hashToken(token));
	return exp !== undefined && exp > nowSeconds;
}

export function revokeToken(token: string | null | undefined): void {
	if (!token) {
		return;
	}
	const nowSeconds = Math.floor(Date.now() / 1000);
	pruneRevokedTokens(nowSeconds);

	let exp = nowSeconds + FALLBACK_REVOCATION_TTL_SECONDS;
	const parts = token.split('.');
	if (parts.length === 3) {
		try {
			const payload = JSON.parse(decodeBase64Url(parts[1])) as JwtPayload;
			if (typeof payload.exp === 'number' && payload.exp > nowSeconds) {
				exp = payload.exp;
			}
		} catch {
			// Fall back to default revocation TTL
		}
	}

	revokedTokenExpiries.set(hashToken(token), exp);
}

interface JwtPayload {
	sub?: unknown;
	username?: unknown;
	role?: unknown;
	roles?: unknown;
	authorities?: unknown;
	globalAdmin?: unknown;
	activeFamilyId?: unknown;
	familyId?: unknown;
	exp?: unknown;
}

function decodeBase64Url(segment: string): string {
	const normalized = segment.replaceAll('-', '+').replaceAll('_', '/');
	const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
	return Buffer.from(padded, 'base64').toString('utf8');
}

function isUserRole(value: unknown): value is UserRole {
	return value === 'ADMIN' || value === 'FAMILY_ADMIN' || value === 'USER';
}

function extractUsername(payload: JwtPayload): string | null {
	if (typeof payload.sub === 'string' && payload.sub.length > 0) {
		return payload.sub;
	}
	if (typeof payload.username === 'string' && payload.username.length > 0) {
		return payload.username;
	}
	return null;
}

function extractAuthorities(payload: JwtPayload): string[] {
	let rawList: unknown[] = [];
	if (Array.isArray(payload.authorities)) {
		rawList = payload.authorities;
	} else if (Array.isArray(payload.roles)) {
		rawList = payload.roles;
	}
	return rawList.filter((item): item is string => typeof item === 'string');
}

function extractRole(payload: JwtPayload, authorities: string[]): UserRole | null {
	if (isUserRole(payload.role)) {
		return payload.role;
	}
	if (authorities.includes('ROLE_ADMIN')) {
		return 'ADMIN';
	}
	if (authorities.includes('ROLE_FAMILY_ADMIN')) {
		return 'FAMILY_ADMIN';
	}
	if (authorities.includes('ROLE_USER')) {
		return 'USER';
	}
	return null;
}

function extractGlobalAdmin(
	payload: JwtPayload,
	role: UserRole | null,
	authorities: string[]
): boolean {
	if (typeof payload.globalAdmin === 'boolean') {
		return payload.globalAdmin;
	}
	return role === 'ADMIN' || authorities.includes('ROLE_ADMIN');
}

function extractOptionalNumber(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function parseJwtUser(token: string): SessionUser | null {
	if (isTokenRevoked(token)) {
		return null;
	}

	const parts = token.split('.');
	if (parts.length !== 3) {
		return null;
	}

	try {
		const payload = JSON.parse(decodeBase64Url(parts[1])) as JwtPayload;
		const nowSeconds = Math.floor(Date.now() / 1000);
		if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
			return null;
		}

		const username = extractUsername(payload);
		if (!username) {
			return null;
		}

		const authorities = extractAuthorities(payload);
		const role = extractRole(payload, authorities);
		const globalAdmin = extractGlobalAdmin(payload, role, authorities);
		const activeFamilyId =
			extractOptionalNumber(payload.activeFamilyId) ?? extractOptionalNumber(payload.familyId);

		return {
			username,
			role,
			globalAdmin,
			activeFamilyId,
			authorities,
			exp: payload.exp
		};
	} catch {
		return null;
	}
}

export function setAuthCookie(cookies: Cookies, accessToken: string, expiresIn?: number): void {
	const parsed = parseJwtUser(accessToken);
	const nowSeconds = Math.floor(Date.now() / 1000);
	const derivedMaxAge = parsed ? Math.max(0, parsed.exp - nowSeconds) : undefined;
	const maxAge =
		typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0
			? Math.floor(expiresIn)
			: derivedMaxAge;

	cookies.set(ACCESS_TOKEN_COOKIE, accessToken, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		...(maxAge !== undefined ? { maxAge } : {})
	});
}

export function setPendingAuthCookie(
	cookies: Cookies,
	accessToken: string,
	expiresIn?: number
): void {
	const parsed = parseJwtUser(accessToken);
	const nowSeconds = Math.floor(Date.now() / 1000);
	const derivedMaxAge = parsed
		? Math.max(0, parsed.exp - nowSeconds)
		: PENDING_AUTH_MAX_AGE_SECONDS;
	const tokenMaxAge =
		typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0
			? Math.floor(expiresIn)
			: derivedMaxAge;
	const maxAge = Math.min(PENDING_AUTH_MAX_AGE_SECONDS, tokenMaxAge);

	cookies.set(PENDING_AUTH_TOKEN_COOKIE, accessToken, {
		path: '/login',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge
	});
}

export function clearPendingAuthCookie(cookies: Cookies): void {
	cookies.delete(PENDING_AUTH_TOKEN_COOKIE, {
		path: '/login',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev
	});
}

function hasControllerWriteAccess(
	user: SessionUser | null | undefined,
	keywords: readonly string[],
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
): boolean {
	if (!user) {
		return false;
	}

	if (user.globalAdmin || user.role === 'ADMIN' || user.role === 'FAMILY_ADMIN') {
		return true;
	}

	const hasWriteAuthority = user.authorities.some((authority) => {
		const normalized = authority.toUpperCase();
		return (
			normalized === 'ROLE_ADMIN' ||
			normalized === 'ROLE_FAMILY_ADMIN' ||
			(normalized.includes('WRITE') && keywords.some((kw) => normalized.includes(kw)))
		);
	});

	if (hasWriteAuthority) {
		return true;
	}

	if (controllerAccess && typeof controllerAccess === 'object') {
		for (const [controller, access] of Object.entries(controllerAccess)) {
			const normalized = controller.toUpperCase();
			if (access === 'READ_WRITE' && keywords.some((kw) => normalized.includes(kw))) {
				return true;
			}
		}
	}

	return false;
}

export function hasImportAccess(
	user: SessionUser | null | undefined,
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
): boolean {
	return hasControllerWriteAccess(user, ['IMPORT'], controllerAccess);
}

export function hasPersonWriteAccess(
	user: SessionUser | null | undefined,
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
): boolean {
	return hasControllerWriteAccess(user, ['PERSON'], controllerAccess);
}

export function hasPhotoWriteAccess(
	user: SessionUser | null | undefined,
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
): boolean {
	return hasControllerWriteAccess(user, ['PHOTO'], controllerAccess);
}

export function hasRelationshipWriteAccess(
	user: SessionUser | null | undefined,
	controllerAccess?: Record<string, 'READ' | 'READ_WRITE'> | null
): boolean {
	return hasControllerWriteAccess(user, ['RELATIONSHIP'], controllerAccess);
}

export function clearAuthCookie(cookies: Cookies): void {
	const cookieOptions = {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: !dev
	};

	cookies.delete(ACCESS_TOKEN_COOKIE, cookieOptions);
	cookies.delete(REFRESH_TOKEN_COOKIE, cookieOptions);
	clearPendingAuthCookie(cookies);
}
