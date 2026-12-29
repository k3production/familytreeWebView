import type { Locale } from '#lib/i18n/messages.js';

const LOCALE_TAGS: Record<Locale, string> = {
	en: 'en-US',
	id: 'id-ID'
};

export function formatDateTime(isoString: string | null | undefined, locale: Locale): string {
	if (!isoString) {
		return '—';
	}

	const date = new Date(isoString);
	if (Number.isNaN(date.getTime())) {
		return '—';
	}

	return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	}).format(date);
}

export function formatFileSize(bytes: number): string {
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`;
	}
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
