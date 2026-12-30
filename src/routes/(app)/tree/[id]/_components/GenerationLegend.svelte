<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import {
		formatGenerationLabel,
		generationColorVar,
		generationPatternClass
	} from '../tree-visuals.js';

	interface Props {
		generationOffsets: number[];
		onclose: () => void;
	}

	let { generationOffsets, onclose }: Props = $props();

	const i18n = getI18nContext();
</script>

<section
	aria-labelledby="tree-legend-heading"
	class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:p-5"
>
	<div class="flex items-center justify-between gap-3">
		<h2 id="tree-legend-heading" class="text-xl font-bold text-brand-ink">
			{i18n.t('tree.legend.heading')}
		</h2>
		<Button
			variant="secondary"
			title={i18n.t('tree.legend.close')}
			aria-label={i18n.t('tree.legend.close')}
			onclick={onclose}
			class="min-h-12 min-w-12 px-2"
		>
			<i class="bi bi-x-lg text-lg leading-none" aria-hidden="true"></i>
		</Button>
	</div>

	<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
		<!-- Generations (color + non-color pattern) -->
		<div class="flex flex-col gap-2">
			<h3 class="text-base font-bold text-brand-ink">{i18n.t('tree.legend.generations')}</h3>
			<ul class="flex flex-col gap-2">
				{#each generationOffsets as offset (offset)}
					<li class="flex items-center gap-3 text-base text-brand-ink">
						<span
							class="inline-block h-4 w-12 shrink-0 rounded-xs border border-brand-ink/30 {generationPatternClass(
								offset
							)}"
							style="background-color: {generationColorVar(offset)};"
							aria-hidden="true"
						></span>
						<span>{formatGenerationLabel(offset, (k) => i18n.t(k))}</span>
					</li>
				{/each}
			</ul>
		</div>

		<!-- Shapes, Icons & Lines -->
		<div class="flex flex-col gap-2">
			<h3 class="text-base font-bold text-brand-ink">{i18n.t('tree.legend.shapesAndIcons')}</h3>
			<ul class="flex flex-col gap-2 text-base text-brand-ink">
				<li class="flex items-center gap-3">
					<span
						class="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-xs border-2 border-sex-male-border bg-sex-male-bg text-sm text-sex-male-border"
						aria-hidden="true"
					>
						<i class="bi bi-gender-male"></i>
					</span>
					<span>{i18n.t('tree.legend.male')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span
						class="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-full border-2 border-sex-female-border bg-sex-female-bg text-sm text-sex-female-border"
						aria-hidden="true"
					>
						<i class="bi bi-gender-female"></i>
					</span>
					<span>{i18n.t('tree.legend.female')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span
						class="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md border-2 border-dashed border-brand-ink bg-brand-card text-sm"
						aria-hidden="true"
					>
						<i class="bi bi-question-circle"></i>
					</span>
					<span>{i18n.t('tree.legend.unknownSex')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span class="inline-flex w-8 shrink-0 justify-center font-bold" aria-hidden="true">
						†
					</span>
					<span>{i18n.t('tree.legend.deceased')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span
						class="inline-block h-5 w-8 shrink-0 rounded-xs border-2 border-brand-ink ring-2 ring-brand-primary ring-offset-1"
						aria-hidden="true"
					></span>
					<span>{i18n.t('tree.legend.centered')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span class="inline-block w-8 shrink-0 border-t-3 border-brand-muted" aria-hidden="true"
					></span>
					<span>{i18n.t('tree.legend.spouse')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span
						class="inline-flex w-8 shrink-0 items-center justify-center gap-1"
						aria-hidden="true"
					>
						<span class="inline-block w-4 border-t-3 border-dashed border-brand-error-border"
						></span>
						<i class="bi bi-heartbreak-fill text-sm text-brand-error-border"></i>
					</span>
					<span>{i18n.t('tree.legend.exSpouse')}</span>
				</li>
				<li class="flex items-center gap-3">
					<span class="inline-flex w-8 shrink-0 justify-center text-gen-0" aria-hidden="true">
						<i class="bi bi-link-45deg text-lg"></i>
					</span>
					<span>{i18n.t('tree.legend.duplicate')}</span>
				</li>
			</ul>
		</div>
	</div>
</section>
