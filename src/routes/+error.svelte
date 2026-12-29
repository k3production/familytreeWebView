<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';

	const i18n = getI18nContext();

	const title = $derived.by(() => {
		if (page.status === 403) {
			return i18n.t('error.403.title');
		}
		if (page.status === 404) {
			return i18n.t('error.404.title');
		}
		return i18n.t('error.generic.title');
	});

	const description = $derived.by(() => {
		if (page.status === 403) {
			return i18n.t('error.403.description');
		}
		if (page.status === 404) {
			return i18n.t('error.404.description');
		}
		return i18n.t('error.generic.description');
	});
</script>

<svelte:head>
	<title>{title} - {i18n.t('app.title')}</title>
</svelte:head>

<main
	class="flex min-h-dvh w-full flex-col items-center justify-center bg-brand-surface px-4 py-8 text-brand-ink sm:px-6 md:px-8"
>
	<section
		aria-labelledby="error-heading"
		class="flex w-full max-w-lg flex-col items-center gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-6 text-center shadow-sm sm:p-8"
	>
		<span
			class="inline-flex size-16 items-center justify-center rounded-full bg-brand-error-bg text-brand-error-ink"
		>
			<i class="bi bi-exclamation-triangle-fill text-3xl leading-none" aria-hidden="true"></i>
		</span>

		<p class="font-mono text-lg font-bold text-brand-muted">{page.status}</p>

		<h1 id="error-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
			{title}
		</h1>

		<p class="text-lg leading-relaxed text-brand-muted">
			{description}
		</p>

		<a href={resolve('/(app)')} class={linkButtonClasses({ size: 'lg', class: 'mt-2' })}>
			<i class="bi bi-house-door-fill text-lg leading-none" aria-hidden="true"></i>
			<span>{i18n.t('error.backHome')}</span>
		</a>
	</section>
</main>
