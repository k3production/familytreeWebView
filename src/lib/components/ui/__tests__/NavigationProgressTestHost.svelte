<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import NavigationProgress from '../NavigationProgress.svelte';

	interface Props {
		active: boolean;
		locale?: Locale;
		barDelayMs?: number;
		pillDelayMs?: number;
	}

	let { active, locale = 'en', barDelayMs = 150, pillDelayMs = 300 }: Props = $props();

	setI18nContext(() => locale);
</script>

<NavigationProgress {active} {barDelayMs} {pillDelayMs} />
