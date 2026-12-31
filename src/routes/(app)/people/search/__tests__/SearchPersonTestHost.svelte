<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import SearchPersonView from '../_components/SearchPersonView.svelte';
	import type { SearchPersonState } from '../search-person-state.svelte.js';

	interface Props {
		state: SearchPersonState;
		hasAnyFamily?: boolean;
		canCreateFamily?: boolean;
	}

	let { state: pageState, hasAnyFamily = true, canCreateFamily = false }: Props = $props();

	setI18nContext(() => 'en');
</script>

<SearchPersonView state={pageState} {hasAnyFamily} {canCreateFamily} />
