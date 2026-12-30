<script lang="ts">
	import './layout.css';
	import { navigating } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import NavigationProgress from '#lib/components/ui/NavigationProgress.svelte';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import { setTextSizeContext } from '#lib/state/text-size.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const i18n = setI18nContext(() => data.locale);
	setTextSizeContext(() => data.textSize);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{i18n.t('app.title')}</title>
</svelte:head>

<NavigationProgress active={navigating.to !== null} />

{@render children()}
