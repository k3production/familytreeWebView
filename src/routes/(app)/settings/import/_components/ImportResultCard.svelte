<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedImportResult } from '../importTypes.js';

	interface Props {
		result: ProjectedImportResult;
		ondismiss: () => void;
	}

	let { result, ondismiss }: Props = $props();

	const i18n = getI18nContext();
</script>

<div
	role="status"
	aria-live="polite"
	class="flex flex-col gap-4 rounded-2xl border-2 border-brand-primary bg-brand-card p-5 text-brand-ink shadow-xs sm:p-6"
>
	<div class="flex items-start justify-between gap-3">
		<div class="flex items-start gap-3">
			<i
				class="bi bi-check-circle-fill mt-0.5 shrink-0 text-2xl leading-none text-brand-primary"
				aria-hidden="true"
			></i>
			<div>
				<h2 class="text-xl font-bold text-brand-primary">
					{i18n.t('import.result.successTitle')}
				</h2>
				<p class="mt-1 text-base leading-relaxed text-brand-muted">
					{i18n.t('import.result.successSummary')}
				</p>
			</div>
		</div>
		<Button
			variant="ghost"
			size="icon"
			onclick={ondismiss}
			aria-label={i18n.t('sidebar.close')}
			title={i18n.t('sidebar.close')}
			class="shrink-0"
		>
			<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
		</Button>
	</div>

	<dl class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">{i18n.t('import.result.source')}</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">{result.source}</dd>
		</div>
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">
				{i18n.t('import.result.personsImported')}
			</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">{result.personsImported}</dd>
		</div>
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">
				{i18n.t('import.result.parentChildImported')}
			</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">
				{result.parentChildRelationshipsImported}
			</dd>
		</div>
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">
				{i18n.t('import.result.partnershipsImported')}
			</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">
				{result.partnershipsImported}
			</dd>
		</div>
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">
				{i18n.t('import.result.additionalFieldsCreated')}
			</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">
				{result.additionalFieldDefinitionsCreated}
			</dd>
		</div>
		<div class="rounded-xl border border-brand-border bg-brand-surface p-3.5">
			<dt class="text-base font-medium text-brand-muted">
				{i18n.t('import.result.additionalFieldValuesImported')}
			</dt>
			<dd class="mt-1 text-lg font-bold text-brand-ink">
				{result.additionalFieldValuesImported}
			</dd>
		</div>
	</dl>

	<p
		class="rounded-xl border border-brand-border bg-brand-surface px-4 py-3 text-base leading-relaxed text-brand-ink"
	>
		<i class="bi bi-info-circle-fill mr-2 text-brand-primary" aria-hidden="true"></i>
		{i18n.t('import.result.relinkUsersNote')}
	</p>

	{#if result.warnings.length > 0}
		<div class="rounded-xl border-2 border-brand-border bg-brand-surface p-4">
			<h3 class="text-base font-bold text-brand-ink">
				{i18n.t('import.result.warningsHeading')} ({result.warnings.length})
			</h3>
			<ul class="mt-2 list-disc space-y-1 pl-5 text-base leading-relaxed text-brand-muted">
				{#each result.warnings as warning, index (`${index}-${warning}`)}
					<li>{warning}</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
