<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils/cn.js';

	interface Props {
		open: boolean;
		onclose: () => void;
		role?: 'dialog' | 'alertdialog';
		labelledBy: string;
		describedBy?: string;
		variant?: 'default' | 'danger';
		maxWidth?: 'lg' | 'xl';
		closeLabel: string;
		children: Snippet;
	}

	let {
		open,
		onclose,
		role = 'dialog',
		labelledBy,
		describedBy,
		variant = 'default',
		maxWidth = 'xl',
		closeLabel,
		children
	}: Props = $props();

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && open) {
			onclose();
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
		{role}
		aria-modal="true"
		aria-labelledby={labelledBy}
		aria-describedby={describedBy}
	>
		<button
			type="button"
			onclick={onclose}
			aria-label={closeLabel}
			class="fixed inset-0 bg-brand-ink/60"
		></button>

		<div
			class={cn(
				'relative z-10 my-auto w-full rounded-2xl border-2 bg-brand-card p-6 shadow-xl sm:p-8',
				maxWidth === 'lg' ? 'max-w-lg' : 'max-w-xl',
				variant === 'danger' ? 'border-brand-error-border' : 'border-brand-border'
			)}
		>
			{@render children()}
		</div>
	</div>
{/if}
