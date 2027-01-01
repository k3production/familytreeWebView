<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import { setTextSizeContext } from '#lib/state/text-size.svelte.js';
	import AppHeader from '../AppHeader.svelte';

	interface Props {
		locale?: Locale;
	}

	let { locale = 'en' }: Props = $props();

	setI18nContext(() => locale);
	setTextSizeContext(() => 'normal');
</script>

<AppHeader
	username="budi.santoso"
	mobileSidebarOpen={false}
	ontogglesidebar={() => {}}
	onclosesidebar={() => {}}
/>
