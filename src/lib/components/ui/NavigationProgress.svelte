<script lang="ts">
	import { untrack } from 'svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';

	interface Props {
		active: boolean;
		barDelayMs?: number;
		pillDelayMs?: number;
	}

	let { active, barDelayMs = 150, pillDelayMs = 300 }: Props = $props();

	const i18n = getI18nContext();

	let showBar = $state(false);
	let showPill = $state(false);
	let progress = $state(0);
	let finishing = $state(false);

	$effect(() => {
		if (active) {
			finishing = false;
			let trickleTimer: ReturnType<typeof setInterval> | undefined;

			const barTimer = setTimeout(() => {
				showBar = true;
				progress = 25;
				trickleTimer = setInterval(() => {
					progress = Math.min(90, progress + (90 - progress) * 0.18);
				}, 250);
			}, barDelayMs);

			const pillTimer = setTimeout(() => {
				showPill = true;
			}, pillDelayMs);

			return () => {
				clearTimeout(barTimer);
				clearTimeout(pillTimer);
				if (trickleTimer !== undefined) {
					clearInterval(trickleTimer);
				}
			};
		}

		showPill = false;

		if (untrack(() => showBar)) {
			progress = 100;
			finishing = true;
			const hideTimer = setTimeout(() => {
				showBar = false;
				finishing = false;
				progress = 0;
			}, 220);

			return () => {
				clearTimeout(hideTimer);
			};
		}

		progress = 0;
		finishing = false;
	});
</script>

{#if showBar}
	<div
		aria-hidden="true"
		data-testid="navigation-progress-bar"
		class={cn(
			'pointer-events-none fixed inset-x-0 top-0 z-50 h-1 bg-brand-primary/15 transition-opacity duration-200 motion-reduce:transition-none',
			finishing ? 'opacity-0' : 'opacity-100'
		)}
	>
		<div
			class="h-full bg-brand-primary transition-[width] duration-200 ease-out motion-reduce:transition-none"
			style:width="{progress}%"
		></div>
	</div>
{/if}

<div
	role="status"
	aria-live="polite"
	aria-atomic="true"
	class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4"
>
	{#if showPill}
		<div
			class="inline-flex items-center gap-2.5 rounded-full border-2 border-brand-primary bg-brand-card px-4 py-2.5 text-base font-semibold whitespace-nowrap text-brand-ink shadow-lg"
		>
			<i
				class="bi bi-arrow-repeat inline-block animate-spin text-lg leading-none text-brand-primary motion-reduce:animate-none"
				aria-hidden="true"
			></i>
			<span>{i18n.t('common.loadingPage')}</span>
		</div>
	{/if}
</div>
