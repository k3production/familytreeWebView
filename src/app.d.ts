import type { Locale } from '#lib/i18n/messages.js';
import type { SessionUser } from '#lib/types/api.js';
import type { TextSize } from '#lib/utils/text-size.js';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: SessionUser | null;
			token: string | null;
			locale: Locale;
			textSize: TextSize;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

declare module '$app/env/private' {
	export const SPRING_API_BASE_URL: string;
	export const ADMIN_CONTACT_EMAIL: string;
	export const FOOTER_COPYRIGHT: string;
	export const FOOTER_CONTACT_INFO: string;
	export const FOOTER_CONTACT_EMAIL: string;
	export const PERSON_ID_SECRET: string;
}

export {};
