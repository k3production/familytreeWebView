import { dev } from '$app/env';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from '#lib/i18n/messages.js';
import { ACCESS_TOKEN_COOKIE, clearAuthCookie, parseJwtUser } from '#lib/server/auth.js';
import { DEFAULT_TEXT_SIZE, isTextSize, TEXT_SIZE_COOKIE } from '#lib/utils/text-size.js';

const PUBLIC_PATHS = new Set(['/login']);

export const handle: Handle = async ({ event, resolve }) => {
	const rawLocale = event.cookies.get(LOCALE_COOKIE);
	const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
	event.locals.locale = locale;

	const rawTextSize = event.cookies.get(TEXT_SIZE_COOKIE);
	const textSize = isTextSize(rawTextSize) ? rawTextSize : DEFAULT_TEXT_SIZE;
	event.locals.textSize = textSize;

	const token = event.cookies.get(ACCESS_TOKEN_COOKIE) ?? null;

	if (token) {
		const user = parseJwtUser(token);
		if (user) {
			event.locals.user = user;
			event.locals.token = token;
		} else {
			clearAuthCookie(event.cookies);
			event.locals.user = null;
			event.locals.token = null;
		}
	} else {
		event.locals.user = null;
		event.locals.token = null;
	}

	const isPublicPath = PUBLIC_PATHS.has(event.url.pathname);

	if (!event.locals.user && !isPublicPath) {
		redirect(303, '/login');
	}

	if (event.locals.user && event.url.pathname === '/login') {
		redirect(303, '/');
	}

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('<html lang="en">', `<html lang="${locale}" data-text-size="${textSize}">`)
	});

	response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet, noimageindex');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'no-referrer');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

	if (!dev) {
		response.headers.set(
			'Strict-Transport-Security',
			'max-age=63072000; includeSubDomains; preload'
		);
	}

	if (event.locals.user) {
		response.headers.set('Cache-Control', 'no-store, private');
		response.headers.set('Pragma', 'no-cache');
	}

	return response;
};
