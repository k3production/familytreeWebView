<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import ImportConfirmModal from '../_components/ImportConfirmModal.svelte';

	interface Props {
		open: boolean;
		submitting?: boolean;
		locale?: Locale;
		oncancel: () => void;
		onconfirm: () => void;
	}

	let { open, submitting = false, locale = 'en', oncancel, onconfirm }: Props = $props();

	setI18nContext(() => locale);
</script>

<ImportConfirmModal {open} {submitting} {oncancel} {onconfirm} />
