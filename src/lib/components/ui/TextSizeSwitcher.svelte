<script lang="ts">
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { getTextSizeContext, type TextSize } from '#lib/state/text-size.svelte.js';
	import { cn } from '#lib/utils/cn.js';

	const i18n = getI18nContext();
	const textSize = getTextSizeContext();

	const SEGMENT_BASE =
		'inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center px-2.5 py-2 font-bold transition-colors focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-brand-primary/30 focus-visible:outline-hidden motion-reduce:transition-none sm:px-3';

	interface SizeOption {
		value: TextSize;
		symbol: string;
		symbolClass: string;
		labelKey: TranslationKey;
		ariaKey: TranslationKey;
	}

	const OPTIONS: readonly SizeOption[] = [
		{
			value: 'normal',
			symbol: 'A',
			symbolClass: 'text-base',
			labelKey: 'textSize.normal',
			ariaKey: 'textSize.switchToNormal'
		},
		{
			value: 'large',
			symbol: 'A+',
			symbolClass: 'text-lg',
			labelKey: 'textSize.large',
			ariaKey: 'textSize.switchToLarge'
		},
		{
			value: 'xlarge',
			symbol: 'A++',
			symbolClass: 'text-xl',
			labelKey: 'textSize.xlarge',
			ariaKey: 'textSize.switchToXlarge'
		}
	];
</script>

<div
	role="group"
	aria-label={i18n.t('textSize.label')}
	class="inline-flex shrink-0 overflow-hidden rounded-xl border-2 border-brand-border bg-brand-card"
>
	{#each OPTIONS as option, index (option.value)}
		<button
			type="button"
			onclick={() => textSize.setSize(option.value)}
			aria-pressed={textSize.size === option.value}
			aria-label={i18n.t(option.ariaKey)}
			title={i18n.t(option.labelKey)}
			class={cn(
				SEGMENT_BASE,
				index > 0 && 'border-l-2 border-brand-border',
				textSize.size === option.value
					? 'bg-brand-primary text-white'
					: 'bg-brand-card text-brand-ink hover:bg-brand-surface'
			)}
		>
			<span aria-hidden="true" class={cn('leading-none', option.symbolClass)}>{option.symbol}</span>
		</button>
	{/each}
</div>
