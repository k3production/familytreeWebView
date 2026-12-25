import { browser } from '$app/env';
import { getContext, setContext } from 'svelte';
import { LOCALE_COOKIE, translate, type Locale, type TranslationKey } from '#lib/i18n/messages.js';

const I18N_CONTEXT_KEY = Symbol('i18n');
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export class I18nState {
	#getServerLocale: () => Locale;
	#override = $state<Locale | null>(null);

	constructor(getServerLocale: () => Locale) {
		this.#getServerLocale = getServerLocale;
	}

	get locale(): Locale {
		return this.#override ?? this.#getServerLocale();
	}

	t(key: TranslationKey): string {
		return translate(this.locale, key);
	}

	setLocale(nextLocale: Locale): void {
		if (this.locale === nextLocale) {
			return;
		}
		this.#override = nextLocale;

		if (browser) {
			document.documentElement.lang = nextLocale;
			const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
			document.cookie = `${LOCALE_COOKIE}=${nextLocale}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secureFlag}`;
		}
	}
}

export function setI18nContext(getServerLocale: () => Locale): I18nState {
	const state = new I18nState(getServerLocale);
	setContext(I18N_CONTEXT_KEY, state);
	return state;
}

export function getI18nContext(): I18nState {
	return getContext<I18nState>(I18N_CONTEXT_KEY);
}
