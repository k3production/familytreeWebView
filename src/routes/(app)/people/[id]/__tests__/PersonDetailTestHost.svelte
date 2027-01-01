<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import PersonDetailView from '../_components/PersonDetailView.svelte';
	import type { PersonDetailState } from '../person-detail-state.svelte.js';

	interface Props {
		state: PersonDetailState;
		locale?: Locale;
		debounceMs?: number;
		onOpenTree?: () => void;
		onPrint?: () => Promise<void> | void;
	}

	let { state: pageState, locale = 'en', debounceMs = 0, onOpenTree, onPrint }: Props = $props();

	setI18nContext(() => locale);
</script>

<PersonDetailView state={pageState} {debounceMs} {onOpenTree} {onPrint} />
