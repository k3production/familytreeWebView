<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import { setTextSizeContext } from '#lib/state/text-size.svelte.js';
	import UserAccountMenu from '../UserAccountMenu.svelte';

	interface Props {
		username?: string;
	}

	let { username = 'budi.santoso' }: Props = $props();

	setI18nContext(() => 'en');
	setTextSizeContext(() => 'normal');
</script>

<div>
	<button type="button">Outside target</button>
	<UserAccountMenu {username} />
</div>
