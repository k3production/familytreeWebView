<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import type { PageProps } from './$types';
	import BackupDownloadCard from './_components/BackupDownloadCard.svelte';
	import BackupRestoreCard from './_components/BackupRestoreCard.svelte';
	import RestoreConfirmModal from './_components/RestoreConfirmModal.svelte';
	import RestoreProgressCard from './_components/RestoreProgressCard.svelte';
	import RestoreResultCard from './_components/RestoreResultCard.svelte';
	import { isTerminalJobStatus } from './backup-helpers.js';
	import { BackupRestoreState } from './backup-restore-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const pageState = new BackupRestoreState();

	onDestroy(() => {
		pageState.destroy();
	});

	const hasActiveFamily = $derived(data.activeFamilyId !== null);
	const hasAnyFamily = $derived((data.availableFamilies?.length ?? 0) > 0);
	const activeFamilyName = $derived(
		data.availableFamilies?.find((family) => family.id === data.activeFamilyId)?.name ?? null
	);

	const effectiveScope = $derived(pageState.resolveScope(data.isGlobalAdmin, data.activeFamilyId));
	const scopeAvailable = $derived(effectiveScope === 'ALL_FAMILIES' || hasActiveFamily);
	const showProgress = $derived(
		pageState.activeJob !== null && !isTerminalJobStatus(pageState.activeJob.status)
	);
</script>

<svelte:head>
	<title>{i18n.t('backup.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section aria-labelledby="backup-heading" class="mx-auto flex w-full max-w-4xl flex-col gap-6">
	<!-- Page Header -->
	<header class="rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6">
		<h1 id="backup-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
			{i18n.t('backup.heading')}
		</h1>
		<p class="mt-1 text-base leading-relaxed text-brand-muted">
			{i18n.t('backup.subtitle')}
		</p>
	</header>

	<!-- Scope Switcher (Global Admin only) -->
	{#if data.isGlobalAdmin}
		<div
			role="tablist"
			aria-label={i18n.t('backup.scope.selectorLabel')}
			class="grid grid-cols-1 gap-3 sm:grid-cols-2"
		>
			<button
				type="button"
				role="tab"
				aria-selected={effectiveScope === 'SINGLE_FAMILY'}
				disabled={pageState.isRestoring}
				onclick={() => pageState.selectScope('SINGLE_FAMILY')}
				class={cn(
					'flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 text-lg font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none',
					effectiveScope === 'SINGLE_FAMILY'
						? 'border-brand-primary bg-brand-primary text-white'
						: 'border-brand-border bg-brand-card text-brand-ink hover:bg-brand-surface'
				)}
			>
				<i class="bi bi-house-heart text-xl leading-none" aria-hidden="true"></i>
				<span>{i18n.t('backup.scope.family')}</span>
			</button>

			<button
				type="button"
				role="tab"
				aria-selected={effectiveScope === 'ALL_FAMILIES'}
				disabled={pageState.isRestoring}
				onclick={() => pageState.selectScope('ALL_FAMILIES')}
				class={cn(
					'flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 text-lg font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none',
					effectiveScope === 'ALL_FAMILIES'
						? 'border-brand-primary bg-brand-primary text-white'
						: 'border-brand-border bg-brand-card text-brand-ink hover:bg-brand-surface'
				)}
			>
				<i class="bi bi-hdd-stack text-xl leading-none" aria-hidden="true"></i>
				<span>{i18n.t('backup.scope.system')}</span>
			</button>
		</div>
	{/if}

	<!-- Missing Active Family Notice on Single-Family Tab -->
	{#if effectiveScope === 'SINGLE_FAMILY' && !hasActiveFamily}
		<Alert icon="bi-exclamation-triangle-fill">
			{#if !hasAnyFamily}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p>{i18n.t('common.noFamilyCreatedNotice')}</p>
					{#if data.isGlobalAdmin}
						<a
							href={resolve('/(app)/settings/families')}
							class={linkButtonClasses({ variant: 'outline-primary', class: 'px-4 py-2' })}
						>
							<i class="bi bi-houses text-lg leading-none" aria-hidden="true"></i>
							<span>{i18n.t('common.goToFamilies')}</span>
						</a>
					{/if}
				</div>
			{:else}
				<p>{i18n.t('backup.familyRequiredNotice')}</p>
			{/if}
		</Alert>
	{/if}

	<!-- Re-authentication Banner if 401 occurred right after Full-System Restore -->
	{#if pageState.reauthNoticeAfter401}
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

	<!-- Async Restore Job Progress -->
	{#if showProgress && pageState.activeJob}
		<RestoreProgressCard
			job={pageState.activeJob}
			disconnected={pageState.pollDisconnected}
			onretry={pageState.retryPoll}
		/>
	{/if}

	<!-- Restore Result -->
	{#if pageState.restoreResult}
		<RestoreResultCard result={pageState.restoreResult} ondismiss={pageState.dismissResult} />
	{/if}

	<!-- Restore Error -->
	{#if pageState.restoreErrorKey}
		<Alert
			variant="error"
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissRestoreError}
			class="rounded-2xl p-5 shadow-xs"
		>
			<h2 class="text-xl font-bold">{i18n.t('backup.result.failureTitle')}</h2>
			<p class="mt-1 text-base leading-relaxed font-medium">{i18n.t(pageState.restoreErrorKey)}</p>
			{#if pageState.restoreErrorDetail}
				<p class="mt-1 text-base leading-relaxed">{pageState.restoreErrorDetail}</p>
			{/if}
		</Alert>
	{/if}

	<!-- Download Backup Card -->
	<BackupDownloadCard
		scope={effectiveScope}
		{activeFamilyName}
		disabled={!scopeAvailable || pageState.isRestoring}
		downloading={pageState.downloadingScope === effectiveScope}
		ondownloadstart={() => pageState.markDownloadStarted(effectiveScope)}
	/>

	<!-- Restore Backup Card -->
	<BackupRestoreCard
		scope={effectiveScope}
		{activeFamilyName}
		disabled={!scopeAvailable}
		file={pageState.selectedFile}
		fileValid={pageState.fileValid}
		fileInvalid={pageState.fileInvalid}
		bind:fileInputEl={pageState.fileInputEl}
		inspecting={pageState.inspecting}
		inspectResult={pageState.inspectResult}
		inspectErrorKey={pageState.inspectErrorKey}
		inspectErrorDetail={pageState.inspectErrorDetail}
		scopeMismatch={pageState.hasScopeMismatch(effectiveScope)}
		updateFamilyMetadata={pageState.updateFamilyMetadata}
		canInspect={pageState.canInspect(scopeAvailable)}
		canRestore={pageState.canOpenRestoreConfirm(effectiveScope, scopeAvailable)}
		isRestoring={pageState.isRestoring}
		onfilechange={pageState.setFile}
		onclearfile={pageState.clearFile}
		oninspect={() => pageState.inspectSelectedFile(scopeAvailable)}
		ondismissinspecterror={pageState.dismissInspectError}
		onupdatefamilymetadatachange={(checked: boolean) => {
			pageState.updateFamilyMetadata = checked;
		}}
		onopenconfirm={() => pageState.openConfirmModal(effectiveScope, scopeAvailable)}
	/>
</section>

<RestoreConfirmModal
	open={pageState.confirmModalOpen}
	scope={effectiveScope}
	{activeFamilyName}
	inspectResult={pageState.inspectResult}
	updateFamilyMetadata={pageState.updateFamilyMetadata}
	systemAcknowledgeChecked={pageState.systemAcknowledgeChecked}
	submitting={pageState.submittingRestore}
	onsystemacknowledgechange={(checked: boolean) => {
		pageState.systemAcknowledgeChecked = checked;
	}}
	oncancel={pageState.closeConfirmModal}
	onconfirm={() => pageState.startRestore(effectiveScope, scopeAvailable)}
/>
