<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ConfirmDeleteModal from '#lib/components/ui/ConfirmDeleteModal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import AdditionalInfoFormModal from './_components/AdditionalInfoFormModal.svelte';
	import AdditionalInfoTable from './_components/AdditionalInfoTable.svelte';
	import { AdditionalInfoState } from './additional-info-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();
	const pageState = new AdditionalInfoState();
</script>

<svelte:head>
	<title>{i18n.t('additionalInfo.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section
	aria-labelledby="additional-info-heading"
	class="mx-auto flex w-full max-w-6xl flex-col gap-6"
>
	<!-- Page Header with right-aligned Add action -->
	<header
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between"
	>
		<div class="min-w-0">
			<h1
				id="additional-info-heading"
				class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
			>
				{i18n.t('additionalInfo.heading')}
			</h1>
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('additionalInfo.subtitle')}
			</p>
		</div>

		<div class="flex shrink-0 items-center justify-end">
			<Button
				onclick={pageState.openAddModal}
				title={i18n.t('additionalInfo.action.add')}
				class="px-4 py-2.5 sm:px-5"
			>
				<i class="bi bi-plus-lg text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('additionalInfo.action.add')}</span>
			</Button>
		</div>
	</header>

	{#if pageState.bannerSuccessKey}
		<Alert
			variant="success"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissBanner}
		>
			<p>{i18n.t(pageState.bannerSuccessKey)}</p>
		</Alert>
	{/if}

	{#if data.errorKey}
		<Alert>
			<p>{i18n.t(data.errorKey)}</p>
		</Alert>
	{:else if data.fields.length === 0}
		<div
			class="rounded-2xl border-2 border-brand-border bg-brand-card p-8 text-center text-lg leading-relaxed text-brand-muted"
		>
			<i class="bi bi-inbox mb-3 block text-4xl text-brand-muted" aria-hidden="true"></i>
			<p>{i18n.t('additionalInfo.empty')}</p>
		</div>
	{:else}
		<AdditionalInfoTable
			fields={data.fields}
			isGlobalAdmin={data.isGlobalAdmin}
			onedit={pageState.openEditModal}
			ondelete={pageState.openDeleteModal}
		/>
	{/if}
</section>

<AdditionalInfoFormModal
	state={pageState}
	isGlobalAdmin={data.isGlobalAdmin}
	activeFamilyId={data.activeFamilyId}
/>

<ConfirmDeleteModal
	open={pageState.modalMode === 'delete'}
	onclose={pageState.closeModal}
	title={i18n.t('additionalInfo.delete.title')}
	titleId="delete-modal-title"
	descriptionId="delete-modal-description"
	recordId={pageState.deleteTarget?.id ?? null}
	submitting={pageState.submitting}
	errorKey={pageState.modalErrorKey}
	onenhance={pageState.handleFormEnhance}
>
	{#if pageState.deleteTarget}
		{i18n.t('additionalInfo.delete.messagePrefix')}
		<strong class="font-bold text-brand-ink">
			{pageState.deleteTarget.displayName} ({pageState.deleteTarget.name})
		</strong>?
		{i18n.t('additionalInfo.delete.messageSuffix')}
	{/if}
</ConfirmDeleteModal>
