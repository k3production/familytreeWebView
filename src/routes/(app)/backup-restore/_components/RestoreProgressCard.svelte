<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { BackupJobStatus } from '#lib/types/api.js';
	import { computeJobProgressPercent, type ProjectedBackupJob } from '../backup-helpers.js';

	interface Props {
		job: ProjectedBackupJob;
		disconnected: boolean;
		onretry: () => void;
	}

	let { job, disconnected, onretry }: Props = $props();

	const i18n = getI18nContext();

	const STATUS_LABEL_KEYS: Record<BackupJobStatus, TranslationKey> = {
		QUEUED: 'backup.job.statusQueued',
		VALIDATING: 'backup.job.statusValidating',
		RESTORING: 'backup.job.statusRestoring',
		COMPLETED: 'backup.job.statusCompleted',
		FAILED: 'backup.job.statusFailed'
	};

	const progressPercent = $derived(
		computeJobProgressPercent(job.status, job.processedItems, job.totalItems)
	);
	const statusLabel = $derived(i18n.t(STATUS_LABEL_KEYS[job.status]));
</script>

<section
	role="status"
	aria-live="polite"
	aria-labelledby="restore-progress-heading"
	data-testid="backup-restore-progress"
	class="flex flex-col gap-4 rounded-2xl border-2 border-brand-primary bg-brand-card p-5 shadow-xs sm:p-6"
>
	<div class="flex items-center gap-3">
		<i
			class="bi bi-arrow-repeat inline-block animate-spin text-2xl leading-none text-brand-primary motion-reduce:animate-none"
			aria-hidden="true"
		></i>
		<div class="min-w-0 flex-1">
			<h2 id="restore-progress-heading" class="text-xl font-bold text-brand-ink">
				{i18n.t('backup.job.heading')}
			</h2>
			<p class="mt-0.5 text-base font-semibold text-brand-primary">
				{statusLabel}
				{#if job.phase}
					— <span class="font-normal text-brand-ink">{job.phase}</span>
				{/if}
			</p>
		</div>
		<span class="text-lg font-bold text-brand-ink">{progressPercent}%</span>
	</div>

	<div
		role="progressbar"
		aria-label={i18n.t('backup.job.heading')}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={progressPercent}
		class="h-4 w-full overflow-hidden rounded-full border border-brand-border bg-brand-surface"
	>
		<div
			class="h-full bg-brand-primary transition-[width] duration-300 motion-reduce:transition-none"
			style="width: {progressPercent}%"
		></div>
	</div>

	{#if job.totalItems > 0}
		<p class="text-base text-brand-muted">
			{i18n.t('backup.job.itemsProgress')}: {job.processedItems} / {job.totalItems}
		</p>
	{/if}

	<p class="text-base text-brand-muted">{i18n.t('backup.job.doNotCloseHint')}</p>

	{#if disconnected}
		<Alert variant="error" icon="bi-wifi-off">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<p>{i18n.t('backup.job.pollDisconnected')}</p>
				<Button type="button" variant="outline-primary" onclick={onretry}>
					<i class="bi bi-arrow-clockwise text-lg leading-none" aria-hidden="true"></i>
					<span>{i18n.t('backup.job.retryCheck')}</span>
				</Button>
			</div>
		</Alert>
	{/if}
</section>
