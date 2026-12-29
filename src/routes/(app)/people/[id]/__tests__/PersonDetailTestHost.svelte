<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import PersonDetailView from '../_components/PersonDetailView.svelte';
	import type { PersonDetailState } from '../person-detail-state.svelte.js';

	interface Props {
		state: PersonDetailState;
		debounceMs?: number;
	}

	let { state: pageState, debounceMs = 0 }: Props = $props();

	setI18nContext(() => 'en');
</script>

<PersonDetailView state={pageState} {debounceMs} />
