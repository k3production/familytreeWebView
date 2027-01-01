<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { BackupTabScope, ProjectedBackupInspect } from '../backup-helpers.js';

	interface Props {
		open: boolean;
		scope: BackupTabScope;
		activeFamilyName: string | null;
		inspectResult: ProjectedBackupInspect | null;
		updateFamilyMetadata: boolean;
		systemAcknowledgeChecked: boolean;
		submitting: boolean;
		onsystemacknowledgechange: (checked: boolean) => void;
		oncancel: () => void;
		onconfirm: () => void;
	}

	let {
		open,
		scope,
		activeFamilyName,
		inspectResult,
		updateFamilyMetadata,
		systemAcknowledgeChecked,
		submitting,
		onsystemacknowledgechange,
		oncancel,
		onconfirm
	}: Props = $props();

	const i18n = getI18nContext();

	const isSystem = $derived(scope === 'ALL_FAMILIES');
	const confirmDisabled = $derived(submitting || (isSystem && !systemAcknowledgeChecked));
</script>

<Modal
	{open}
	onclose={oncancel}
	role="alertdialog"
	variant="danger"
	labelledBy="restore-confirm-title"
	describedBy="restore-confirm-desc"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div class="flex items-start gap-3">
			<div
				class="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-brand-error-border bg-brand-error-bg text-brand-error-ink"
				aria-hidden="true"
			>
				<i class="bi bi-exclamation-triangle-fill text-2xl leading-none"></i>
			</div>
			<div class="min-w-0 flex-1">
				<h2
					id="restore-confirm-title"
					class="text-xl leading-snug font-bold text-brand-ink sm:text-2xl"
				>
					{isSystem ? i18n.t('backup.confirm.systemTitle') : i18n.t('backup.confirm.familyTitle')}
				</h2>
				<p id="restore-confirm-desc" class="mt-2 text-base leading-relaxed text-brand-ink">
					{isSystem
						? i18n.t('backup.confirm.systemWarning')
						: i18n.t('backup.confirm.familyWarning')}
				</p>
			</div>
		</div>

		{#if !isSystem && activeFamilyName}
			<div class="rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-3 text-base">
				<p class="font-semibold text-brand-ink">
					{i18n.t('backup.confirm.targetFamilyLabel')}: {activeFamilyName}
				</p>
				{#if updateFamilyMetadata}
					<p class="mt-1 text-brand-muted">{i18n.t('backup.confirm.updateMetadataNote')}</p>
				{/if}
			</div>
		{/if}

		{#if inspectResult}
			<div
				class="rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-3 text-base text-brand-ink"
			>
				<p class="font-semibold">{i18n.t('backup.confirm.archiveSummaryHeading')}</p>
				<p class="mt-1 text-brand-muted">
					{inspectResult.counts.persons}
					{i18n.t('backup.counts.persons')} ·
					{inspectResult.counts.personPhotos}
					{i18n.t('backup.counts.personPhotos')}
					{#if isSystem}
						· {inspectResult.counts.families}
						{i18n.t('backup.counts.families')} ·
						{inspectResult.counts.users}
						{i18n.t('backup.counts.users')}
					{/if}
				</p>
			</div>
		{/if}

		{#if isSystem}
			<label
				class="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg px-4 py-3 text-base font-medium text-brand-error-ink"
			>
				<input
					type="checkbox"
					checked={systemAcknowledgeChecked}
					disabled={submitting}
					onchange={(event) => onsystemacknowledgechange(event.currentTarget.checked)}
					class="mt-1 size-5 shrink-0 accent-brand-error-ink"
				/>
				<span>{i18n.t('backup.confirm.systemAcknowledge')}</span>
			</label>
		{/if}

		<div class="flex flex-wrap items-center justify-center gap-3 pt-2">
			<Button type="button" variant="secondary" size="lg" disabled={submitting} onclick={oncancel}>
				{i18n.t('common.cancel')}
			</Button>
			<Button
				type="button"
				variant="danger"
				size="lg"
				disabled={confirmDisabled}
				onclick={onconfirm}
			>
				<i
					class="bi {submitting
						? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
						: 'bi-arrow-counterclockwise'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span>
					{submitting
						? i18n.t('backup.confirm.starting')
						: isSystem
							? i18n.t('backup.confirm.systemConfirmButton')
							: i18n.t('backup.confirm.familyConfirmButton')}
				</span>
			</Button>
		</div>
	</div>
</Modal>
