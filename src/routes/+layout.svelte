<script lang="ts">
	import 'bootstrap-icons/font/bootstrap-icons.css';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const i18n = setI18nContext(() => data.locale);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{i18n.t('app.title')}</title>
</svelte:head>

{@render children()}
