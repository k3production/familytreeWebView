<script lang="ts">
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedBackupRestoreResult } from '../backup-helpers.js';

	interface Props {
		result: ProjectedBackupRestoreResult;
		ondismiss: () => void;
	}

	let { result, ondismiss }: Props = $props();

	const i18n = getI18nContext();

	const isSystem = $derived(result.scope === 'ALL_FAMILIES');

	const countEntries = $derived.by(() => {
		const c = result.restoredCounts;
		const entries: Array<{ label: string; value: number }> = [];
		if (isSystem) {
			entries.push(
				{ label: i18n.t('backup.counts.families'), value: c.families },
				{ label: i18n.t('backup.counts.users'), value: c.users },
				{ label: i18n.t('backup.counts.memberships'), value: c.memberships }
			);
		}
		entries.push(
			{ label: i18n.t('backup.counts.persons'), value: c.persons },
			{ label: i18n.t('backup.counts.personPhotos'), value: c.personPhotos },
			{
				label: i18n.t('backup.counts.parentChildRelationships'),
				value: c.parentChildRelationships
			},
			{
				label: i18n.t('backup.counts.partnershipRelationships'),
				value: c.partnershipRelationships
			},
			{
				label: i18n.t('backup.counts.additionalFieldDefinitions'),
				value: c.additionalFieldDefinitions
			},
			{
				label: i18n.t('backup.counts.personAdditionalFieldValues'),
				value: c.personAdditionalFieldValues
			}
		);
		if (isSystem) {
			entries.push(
				{ label: i18n.t('backup.counts.changeRequests'), value: c.changeRequests },
				{ label: i18n.t('backup.counts.stagedPhotos'), value: c.stagedPhotos }
			);
		}
		return entries;
	});
</script>

<section
	role="status"
	aria-live="polite"
	aria-labelledby="restore-result-heading"
	data-testid="backup-restore-result"
	class="border-brand-success-border bg-brand-success-bg text-brand-success-ink flex flex-col gap-4 rounded-2xl border-2 p-5 shadow-xs sm:p-6"
>
	<div class="flex items-start justify-between gap-3">
		<div class="flex items-start gap-3">
			<i class="bi bi-check-circle-fill mt-0.5 shrink-0 text-2xl leading-none" aria-hidden="true"
			></i>
			<div>
				<h2 id="restore-result-heading" class="text-xl font-bold">
					{i18n.t('backup.result.successTitle')}
				</h2>
				<p class="mt-1 text-base leading-relaxed">
					{isSystem
						? i18n.t('backup.result.systemSuccessDescription')
						: i18n.t('backup.result.familySuccessDescription')}
				</p>
			</div>
		</div>

		{#if !result.reauthenticationRequired}
			<Button type="button" variant="secondary" onclick={ondismiss} title={i18n.t('sidebar.close')}>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('sidebar.close')}</span>
			</Button>
		{/if}
	</div>

	{#if result.reauthenticationRequired}
		<Alert variant="error" icon="bi-shield-lock-fill">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<p class="font-semibold">{i18n.t('backup.result.reauthNotice')}</p>
				<a href={resolve('/login')} class={linkButtonClasses({ variant: 'primary', size: 'lg' })}>
					<i class="bi bi-box-arrow-in-right text-lg leading-none" aria-hidden="true"></i>
					<span>{i18n.t('backup.result.signInAgain')}</span>
				</a>
			</div>
		</Alert>
	{/if}

	<dl class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
		{#each countEntries as entry (entry.label)}
			<div
				class="border-brand-success-border rounded-lg border bg-brand-card px-3 py-2.5 text-brand-ink"
			>
				<dt class="text-base text-brand-muted">{entry.label}</dt>
				<dd class="mt-0.5 text-xl font-bold">{entry.value}</dd>
			</div>
		{/each}

		{#if !isSystem}
			<div
				class="border-brand-success-border rounded-lg border bg-brand-card px-3 py-2.5 text-brand-ink"
			>
				<dt class="text-base text-brand-muted">{i18n.t('backup.result.membershipsRelinked')}</dt>
				<dd class="mt-0.5 text-xl font-bold">{result.membershipsRelinked}</dd>
			</div>
		{/if}
	</dl>

	{#if result.sourceSchemaVersion !== result.targetSchemaVersion}
		<p class="text-base font-medium">
			{i18n.t('backup.result.migratedSchemaNote')}: v{result.sourceSchemaVersion} → v{result.targetSchemaVersion}
		</p>
	{/if}

	{#if result.warnings.length > 0}
		<div class="border-brand-success-border rounded-xl border bg-brand-card p-4 text-brand-ink">
			<h3 class="text-base font-semibold">{i18n.t('backup.warningsHeading')}</h3>
			<ul class="mt-2 list-disc space-y-1 pl-5 text-base">
				{#each result.warnings as warning, index (`${index}-${warning}`)}
					<li>{warning}</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>
