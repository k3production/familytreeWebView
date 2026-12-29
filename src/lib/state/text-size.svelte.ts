import { browser } from '$app/env';
import { getContext, setContext } from 'svelte';
import { TEXT_SIZE_COOKIE, type TextSize } from '#lib/utils/text-size.js';

export type { TextSize };

const TEXT_SIZE_CONTEXT_KEY = Symbol('textSize');
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export class TextSizeState {
	#getServerTextSize: () => TextSize;
	#override = $state<TextSize | null>(null);

	constructor(getServerTextSize: () => TextSize) {
		this.#getServerTextSize = getServerTextSize;
	}

	get size(): TextSize {
		return this.#override ?? this.#getServerTextSize();
	}

	setSize(nextSize: TextSize): void {
		if (this.size === nextSize) {
			return;
		}
		this.#override = nextSize;

		if (browser) {
			document.documentElement.dataset.textSize = nextSize;
			const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
			document.cookie = `${TEXT_SIZE_COOKIE}=${nextSize}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secureFlag}`;
		}
	}
}

export function setTextSizeContext(getServerTextSize: () => TextSize): TextSizeState {
	const state = new TextSizeState(getServerTextSize);
	setContext(TEXT_SIZE_CONTEXT_KEY, state);
	return state;
}

export function getTextSizeContext(): TextSizeState {
	return getContext<TextSizeState>(TEXT_SIZE_CONTEXT_KEY);
}
