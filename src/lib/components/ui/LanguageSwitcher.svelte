<script lang="ts">
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';

	interface Props {
		showLabels?: boolean;
	}

	let { showLabels = false }: Props = $props();

	const i18n = getI18nContext();

	const SEGMENT_BASE =
		'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-1.5 px-2.5 py-2 text-base font-semibold transition-colors focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-brand-primary/30 focus-visible:outline-hidden motion-reduce:transition-none sm:px-3';
</script>

<div
	role="group"
	aria-label={i18n.t('language.label')}
	class="inline-flex shrink-0 overflow-hidden rounded-xl border-2 border-brand-border bg-brand-card"
>
	<button
		type="button"
		onclick={() => i18n.setLocale('en')}
		aria-pressed={i18n.locale === 'en'}
		aria-label={i18n.t('language.switchToEn')}
		title={i18n.t('language.en')}
		class={cn(
			SEGMENT_BASE,
			i18n.locale === 'en'
				? 'bg-brand-primary text-white'
				: 'bg-brand-card text-brand-ink hover:bg-brand-surface'
		)}
	>
		<!-- UK Flag (Union Jack) -->
		<svg
			aria-hidden="true"
			viewBox="0 0 60 40"
			class="h-5 w-7 shrink-0 rounded-xs border border-brand-border/60"
		>
			<rect width="60" height="40" fill="#012169" />
			<path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" stroke-width="8" />
			<path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" stroke-width="4" />
			<path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" stroke-width="12" />
			<path d="M30,0 V40 M0,20 H60" stroke="#C8102E" stroke-width="7" />
		</svg>
		<span class={showLabels ? undefined : 'sr-only sm:not-sr-only'}>EN</span>
	</button>

	<button
		type="button"
		onclick={() => i18n.setLocale('id')}
		aria-pressed={i18n.locale === 'id'}
		aria-label={i18n.t('language.switchToId')}
		title={i18n.t('language.id')}
		class={cn(
			SEGMENT_BASE,
			'border-l-2 border-brand-border',
			i18n.locale === 'id'
				? 'bg-brand-primary text-white'
				: 'bg-brand-card text-brand-ink hover:bg-brand-surface'
		)}
	>
		<!-- Indonesian Flag (Sang Saka Merah Putih) -->
		<svg
			aria-hidden="true"
			viewBox="0 0 60 40"
			class="h-5 w-7 shrink-0 rounded-xs border border-brand-border/60"
		>
			<rect width="60" height="20" fill="#CE1126" />
			<rect y="20" width="60" height="20" fill="#FFFFFF" />
		</svg>
		<span class={showLabels ? undefined : 'sr-only sm:not-sr-only'}>ID</span>
	</button>
</div>
