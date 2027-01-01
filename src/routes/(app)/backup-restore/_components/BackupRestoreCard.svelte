<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import { formatDateTime } from '#lib/utils/format.js';
	import {
		formatBytes,
		type BackupTabScope,
		type ProjectedBackupInspect
	} from '../backup-helpers.js';

	interface Props {
		scope: BackupTabScope;
		activeFamilyName: string | null;
		disabled: boolean;
		file: File | null;
		fileValid: boolean;
		fileInvalid: boolean;
		fileInputEl: HTMLInputElement | null;
		inspecting: boolean;
		inspectResult: ProjectedBackupInspect | null;
		inspectErrorKey: TranslationKey | null;
		inspectErrorDetail: string | null;
		scopeMismatch: boolean;
		updateFamilyMetadata: boolean;
		canInspect: boolean;
		canRestore: boolean;
		isRestoring: boolean;
		onfilechange: (file: File | null) => void;
		onclearfile: () => void;
		oninspect: () => void;
		ondismissinspecterror: () => void;
		onupdatefamilymetadatachange: (value: boolean) => void;
		onopenconfirm: () => void;
	}

	let {
		scope,
		activeFamilyName,
		disabled,
		file,
		fileValid,
		fileInvalid,
		fileInputEl = $bindable<HTMLInputElement | null>(null),
		inspecting,
		inspectResult,
		inspectErrorKey,
		inspectErrorDetail,
		scopeMismatch,
		updateFamilyMetadata,
		canInspect,
		canRestore,
		isRestoring,
		onfilechange,
		onclearfile,
		oninspect,
		ondismissinspecterror,
		onupdatefamilymetadatachange,
		onopenconfirm
	}: Props = $props();

	const i18n = getI18nContext();

	const isSystem = $derived(scope === 'ALL_FAMILIES');
	const headingId = $derived(isSystem ? 'backup-restore-system' : 'backup-restore-family');
	const inputId = $derived(isSystem ? 'backup-file-system' : 'backup-file-family');
	const hintId = $derived(`${inputId}-hint`);

	const countEntries = $derived.by(() => {
		if (!inspectResult) return [];
		const c = inspectResult.counts;
		const entries: Array<{ label: string; value: number }> = [];
		if (inspectResult.scope === 'ALL_FAMILIES') {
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
		if (inspectResult.scope === 'ALL_FAMILIES') {
			entries.push(
				{ label: i18n.t('backup.counts.changeRequests'), value: c.changeRequests },
				{ label: i18n.t('backup.counts.stagedPhotos'), value: c.stagedPhotos }
			);
		}
		return entries;
	});

	function handleInputChange(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		onfilechange(target.files?.[0] ?? null);
	}
</script>

<section
	aria-labelledby={headingId}
	class="flex flex-col gap-5 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
>
	<div class="flex items-start gap-3">
		<div
			class="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-brand-border bg-brand-surface text-brand-primary"
			aria-hidden="true"
		>
			<i class="bi bi-arrow-counterclockwise text-2xl leading-none"></i>
		</div>
		<div class="min-w-0 flex-1">
			<h2 id={headingId} class="text-xl leading-snug font-bold text-brand-ink sm:text-2xl">
				{isSystem ? i18n.t('backup.restore.systemTitle') : i18n.t('backup.restore.familyTitle')}
			</h2>
			{#if !isSystem && activeFamilyName}
				<p class="mt-1 text-base font-semibold text-brand-primary">
					{i18n.t('backup.scope.activeFamilyLabel')}: {activeFamilyName}
				</p>
			{/if}
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{isSystem
					? i18n.t('backup.restore.systemDescription')
					: i18n.t('backup.restore.familyDescription')}
			</p>
		</div>
	</div>

	<!-- Step 1: File Picker & Inspect -->
	<div class="flex flex-col gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4">
		<label for={inputId} class="text-base font-semibold text-brand-ink">
			{i18n.t('backup.restore.fileLabel')}
			<span class="text-brand-error-ink" aria-hidden="true">*</span>
		</label>

		<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
			<input
				bind:this={fileInputEl}
				id={inputId}
				type="file"
				accept=".zip,.ZIP,application/zip"
				disabled={disabled || inspecting || isRestoring}
				aria-describedby={hintId}
				aria-invalid={fileInvalid || undefined}
				onchange={handleInputChange}
				class={cn(
					'block min-h-12 w-full flex-1 cursor-pointer rounded-xl border-2 bg-brand-card px-3 py-2 text-base text-brand-ink file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-primary file:px-4 file:py-2 file:text-base file:font-semibold file:text-white hover:file:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-60',
					fileInvalid ? 'border-brand-error-border' : 'border-brand-border'
				)}
			/>

			{#if file}
				<Button
					type="button"
					variant="secondary"
					disabled={inspecting || isRestoring}
					onclick={onclearfile}
					title={i18n.t('backup.restore.clearFile')}
				>
					<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
					<span>{i18n.t('backup.restore.clearFile')}</span>
				</Button>
			{/if}
		</div>

		<p id={hintId} class="text-base leading-relaxed text-brand-muted">
			{#if file && fileValid}
				<span class="font-medium text-brand-ink">
					{file.name} ({formatBytes(file.size)})
				</span>
			{:else if fileInvalid}
				<span class="font-medium text-brand-error-ink">
					{i18n.t('backup.error.zipExtensionRequired')}
				</span>
			{:else}
				{i18n.t('backup.restore.fileHint')}
			{/if}
		</p>

		<div class="flex flex-wrap items-center gap-3 pt-1">
			<Button
				type="button"
				variant="outline-primary"
				size="lg"
				disabled={!canInspect}
				onclick={oninspect}
				class="w-full sm:w-auto"
			>
				<i
					class={cn(
						'bi text-xl leading-none',
						inspecting
							? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
							: 'bi-search'
					)}
					aria-hidden="true"
				></i>
				<span>
					{inspecting ? i18n.t('backup.inspect.inspecting') : i18n.t('backup.inspect.button')}
				</span>
			</Button>

			{#if inspecting}
				<p role="status" aria-live="polite" class="text-base font-medium text-brand-muted">
					{i18n.t('backup.inspect.statusMessage')}
				</p>
			{/if}
		</div>
	</div>

	{#if inspectErrorKey}
		<Alert
			variant="error"
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={ondismissinspecterror}
		>
			<p class="font-semibold">{i18n.t(inspectErrorKey)}</p>
			{#if inspectErrorDetail}
				<p class="mt-1 text-base">{inspectErrorDetail}</p>
			{/if}
		</Alert>
	{/if}

	<!-- Inspection Preview -->
	{#if inspectResult}
		<div
			data-testid="backup-inspect-summary"
			class="flex flex-col gap-4 rounded-xl border-2 border-brand-border bg-brand-surface p-4 sm:p-5"
		>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h3 class="text-lg font-bold text-brand-ink">
					{i18n.t('backup.inspect.summaryHeading')}
				</h3>
				<span
					class={cn(
						'inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-base font-semibold',
						inspectResult.compatible && !scopeMismatch
							? 'border-brand-success-border bg-brand-success-bg text-brand-success-ink'
							: 'border-brand-error-border bg-brand-error-bg text-brand-error-ink'
					)}
				>
					<i
						class="bi {inspectResult.compatible && !scopeMismatch
							? 'bi-check-circle-fill'
							: 'bi-x-circle-fill'} text-base leading-none"
						aria-hidden="true"
					></i>
					<span>
						{!inspectResult.compatible
							? i18n.t('backup.inspect.statusIncompatible')
							: scopeMismatch
								? i18n.t('backup.inspect.statusScopeMismatch')
								: i18n.t('backup.inspect.statusCompatible')}
					</span>
				</span>
			</div>

			{#if !inspectResult.compatible}
				<Alert variant="error" icon="bi-exclamation-triangle-fill">
					<p class="font-semibold">{i18n.t('backup.inspect.incompatibleNotice')}</p>
					{#if inspectResult.incompatibilityReason}
						<p class="mt-1">{inspectResult.incompatibilityReason}</p>
					{/if}
				</Alert>
			{:else if scopeMismatch}
				<Alert variant="error" icon="bi-exclamation-triangle-fill">
					<p class="font-semibold">
						{isSystem
							? i18n.t('backup.inspect.mismatchExpectedSystem')
							: i18n.t('backup.inspect.mismatchExpectedFamily')}
					</p>
				</Alert>
			{/if}

			<dl class="grid grid-cols-1 gap-3 text-base sm:grid-cols-2">
				<div class="rounded-lg border border-brand-border bg-brand-card p-3">
					<dt class="text-brand-muted">{i18n.t('backup.inspect.scopeLabel')}</dt>
					<dd class="mt-0.5 font-semibold text-brand-ink">
						{inspectResult.scope === 'ALL_FAMILIES'
							? i18n.t('backup.scope.system')
							: i18n.t('backup.scope.family')}
					</dd>
				</div>

				{#if inspectResult.sourceFamilyName}
					<div class="rounded-lg border border-brand-border bg-brand-card p-3">
						<dt class="text-brand-muted">{i18n.t('backup.inspect.sourceFamilyLabel')}</dt>
						<dd class="mt-0.5 font-semibold text-brand-ink">{inspectResult.sourceFamilyName}</dd>
					</div>
				{/if}

				{#if inspectResult.exportedAt}
					<div class="rounded-lg border border-brand-border bg-brand-card p-3">
						<dt class="text-brand-muted">{i18n.t('backup.inspect.exportedAtLabel')}</dt>
						<dd class="mt-0.5 font-semibold text-brand-ink">
							{formatDateTime(inspectResult.exportedAt, i18n.locale)}
						</dd>
					</div>
				{/if}

				<div class="rounded-lg border border-brand-border bg-brand-card p-3">
					<dt class="text-brand-muted">{i18n.t('backup.inspect.schemaVersionLabel')}</dt>
					<dd class="mt-0.5 font-semibold text-brand-ink">
						v{inspectResult.sourceSchemaVersion}
						{#if inspectResult.migrationRequired}
							<span class="font-normal text-brand-muted">
								→ v{inspectResult.currentSchemaVersion} ({i18n.t('backup.inspect.migrationNote')})
							</span>
						{/if}
					</dd>
				</div>
			</dl>

			<div>
				<h4 class="mb-2 text-base font-semibold text-brand-ink">
					{i18n.t('backup.inspect.contentsHeading')}
				</h4>
				<dl class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
					{#each countEntries as entry (entry.label)}
						<div class="rounded-lg border border-brand-border bg-brand-card px-3 py-2.5">
							<dt class="text-base text-brand-muted">{entry.label}</dt>
							<dd class="mt-0.5 text-xl font-bold text-brand-ink">{entry.value}</dd>
						</div>
					{/each}
				</dl>
			</div>

			{#if inspectResult.warnings.length > 0}
				<div class="rounded-lg border-2 border-brand-border bg-brand-card p-3.5">
					<h4 class="flex items-center gap-2 text-base font-semibold text-brand-ink">
						<i class="bi bi-exclamation-triangle-fill text-brand-primary" aria-hidden="true"></i>
						<span>{i18n.t('backup.warningsHeading')}</span>
					</h4>
					<ul class="mt-2 list-disc space-y-1 pl-5 text-base text-brand-ink">
						{#each inspectResult.warnings as warning, index (`${index}-${warning}`)}
							<li>{warning}</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	{/if}

	<!-- Step 2: Options & Restore Action -->
	{#if !isSystem}
		<label
			class={cn(
				'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-3 text-base font-medium text-brand-ink',
				(disabled || isRestoring) && 'cursor-not-allowed opacity-60'
			)}
		>
			<input
				type="checkbox"
				checked={updateFamilyMetadata}
				disabled={disabled || isRestoring}
				onchange={(event) => onupdatefamilymetadatachange(event.currentTarget.checked)}
				class="size-5 shrink-0 accent-brand-primary"
			/>
			<span>{i18n.t('backup.restore.updateMetadataLabel')}</span>
		</label>
	{/if}

	<div class="flex flex-wrap items-center justify-center gap-3 pt-1">
		<Button
			type="button"
			variant="danger"
			size="lg"
			disabled={!canRestore}
			onclick={onopenconfirm}
			class="w-full min-w-52 sm:w-auto"
		>
			<i class="bi bi-arrow-counterclockwise text-xl leading-none" aria-hidden="true"></i>
			<span>
				{isSystem ? i18n.t('backup.restore.systemButton') : i18n.t('backup.restore.familyButton')}
			</span>
		</Button>
	</div>
</section>
