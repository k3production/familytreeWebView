<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';
	import AddMemberView from '../_components/AddMemberView.svelte';

	interface Props {
		state: AddMemberState;
		debounceMs?: number;
	}

	let { state: pageState, debounceMs = 0 }: Props = $props();

	setI18nContext(() => 'en');
</script>

<AddMemberView state={pageState} {debounceMs} />
