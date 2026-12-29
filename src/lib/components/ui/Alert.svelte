<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';

	interface Props {
		variant?: 'error' | 'success';
		icon?: string;
		dismissible?: boolean;
		dismissLabel?: string;
		ondismiss?: () => void;
		class?: string;
		children: Snippet;
	}

	let {
		variant = 'error',
		icon,
		dismissible = false,
		dismissLabel,
		ondismiss,
		class: className = '',
		children
	}: Props = $props();

	const i18n = getI18nContext();
	const resolvedDismissLabel = $derived(dismissLabel ?? i18n.t('sidebar.close'));

	const resolvedIcon = $derived(
		icon ?? (variant === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-circle')
	);
</script>

<div
	role={variant === 'error' ? 'alert' : 'status'}
	aria-live={variant === 'error' ? 'assertive' : 'polite'}
	class={cn(
		'flex items-start justify-between gap-3 rounded-xl border-2 p-4 text-base leading-relaxed font-medium',
		variant === 'error'
			? 'border-brand-error-border bg-brand-error-bg text-brand-error-ink'
			: 'border-brand-primary bg-brand-card text-brand-primary',
		className
	)}
>
	<div class="flex min-w-0 flex-1 items-start gap-3">
		<i class={cn('bi mt-0.5 shrink-0 text-xl leading-none', resolvedIcon)} aria-hidden="true"></i>
		<div class="min-w-0 flex-1">
			{@render children()}
		</div>
	</div>

	{#if dismissible && ondismiss}
		<button
			type="button"
			onclick={ondismiss}
			aria-label={resolvedDismissLabel}
			title={resolvedDismissLabel}
			class={cn(
				'inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors focus-visible:ring-4 focus-visible:outline-hidden motion-reduce:transition-none',
				variant === 'error'
					? 'text-brand-error-ink hover:bg-brand-card/60 focus-visible:ring-brand-error-border/25'
					: 'text-brand-primary hover:bg-brand-surface focus-visible:ring-brand-primary/25'
			)}
		>
			<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
		</button>
	{/if}
</div>
