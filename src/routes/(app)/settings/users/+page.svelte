<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ConfirmDeleteModal from '#lib/components/ui/ConfirmDeleteModal.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import TemporaryPasswordModal from './_components/TemporaryPasswordModal.svelte';
	import UserFormModal from './_components/UserFormModal.svelte';
	import UsersTable from './_components/UsersTable.svelte';
	import { UsersState } from './users-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();
	const pageState = new UsersState({
		isGlobalAdminContext: () => data.isGlobalAdminContext,
		hasActiveFamily: () => data.activeFamilyId !== null
	});

	onMount(() => {
		if (data.prefillAdd) {
			pageState.openAddModal(data.prefilledPerson);
		}
	});
</script>

<svelte:head>
	<title>{i18n.t('users.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section aria-labelledby="users-heading" class="mx-auto flex w-full max-w-6xl flex-col gap-6">
	<!-- Page Header with right-aligned Add action -->
	<header
		class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6 md:flex-row md:items-center md:justify-between"
	>
		<div class="min-w-0">
			<h1 id="users-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
				{i18n.t('users.heading')}
			</h1>
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{i18n.t('users.subtitle')}
			</p>
		</div>

		<div class="flex shrink-0 items-center justify-end">
			<Button
				onclick={() => pageState.openAddModal()}
				title={i18n.t('users.action.add')}
				class="px-4 py-2.5 sm:px-5"
			>
				<i class="bi bi-plus-lg text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('users.action.add')}</span>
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

	{#if pageState.bannerErrorKey}
		<Alert dismissible dismissLabel={i18n.t('sidebar.close')} ondismiss={pageState.dismissBanner}>
			<p>{i18n.t(pageState.bannerErrorKey)}</p>
		</Alert>
	{/if}

	{#if data.errorKey}
		<Alert>
			<p>{i18n.t(data.errorKey)}</p>
		</Alert>
	{:else if data.users.length === 0}
		<div
			class="rounded-2xl border-2 border-brand-border bg-brand-card p-8 text-center text-lg leading-relaxed text-brand-muted"
		>
			<i class="bi bi-people mb-3 block text-4xl text-brand-muted" aria-hidden="true"></i>
			<p>{i18n.t('users.empty')}</p>
		</div>
	{:else}
		<UsersTable
			users={data.users}
			pagination={data.pagination}
			isGlobalAdmin={data.isGlobalAdminContext}
			submitting={pageState.submitting}
			onedit={pageState.openEditModal}
			onreset={pageState.openResetModal}
			ondisable={pageState.openDisableModal}
			ondelete={pageState.openDeleteModal}
			onenhance={pageState.handleFormEnhance}
		/>
	{/if}
</section>

<UserFormModal state={pageState} families={data.families} />

<TemporaryPasswordModal state={pageState} />

<!-- Disable User Confirmation Modal -->
<Modal
	open={pageState.modalMode === 'disable' && pageState.actionTarget !== null}
	onclose={pageState.closeModal}
	role="alertdialog"
	maxWidth="lg"
	labelledBy="disable-user-modal-title"
	describedBy="disable-user-modal-description"
	closeLabel={i18n.t('sidebar.close')}
>
	{#if pageState.actionTarget}
		<div class="mb-4 flex items-center gap-3">
			<span
				class="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-error-bg text-brand-error-ink"
			>
				<i class="bi bi-person-slash text-2xl leading-none" aria-hidden="true"></i>
			</span>
			<h2 id="disable-user-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{i18n.t('users.disable.title')}
			</h2>
		</div>

		{#if pageState.modalErrorKey}
			<Alert class="mb-4">
				<p>{i18n.t(pageState.modalErrorKey)}</p>
			</Alert>
		{/if}

		<p id="disable-user-modal-description" class="text-lg leading-relaxed text-brand-ink">
			{i18n.t('users.disable.messagePrefix')}
			<strong class="font-bold">{pageState.actionTarget.username}</strong>?
			{i18n.t('users.disable.messageSuffix')}
		</p>

		<form
			method="POST"
			action="?/toggleEnabled"
			use:enhance={pageState.handleFormEnhance}
			class="mt-6 flex flex-row items-center justify-center gap-3"
		>
			<input type="hidden" name="id" value={pageState.actionTarget.id} />
			<input type="hidden" name="enabled" value="false" />

			<Button
				type="submit"
				variant="danger"
				disabled={pageState.submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<i class="bi bi-person-slash text-lg leading-none" aria-hidden="true"></i>
				<span>
					{pageState.submitting ? i18n.t('common.saving') : i18n.t('common.confirm')}
				</span>
			</Button>

			<Button
				variant="secondary"
				onclick={pageState.closeModal}
				disabled={pageState.submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<span>{i18n.t('common.cancel')}</span>
			</Button>
		</form>
	{/if}
</Modal>

<!-- Reset Password Confirmation Modal -->
<Modal
	open={pageState.modalMode === 'reset' && pageState.actionTarget !== null}
	onclose={pageState.closeModal}
	role="alertdialog"
	maxWidth="lg"
	labelledBy="reset-password-modal-title"
	describedBy="reset-password-modal-description"
	closeLabel={i18n.t('sidebar.close')}
>
	{#if pageState.actionTarget}
		<div class="mb-4 flex items-center gap-3">
			<span
				class="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand-primary"
			>
				<i class="bi bi-key-fill text-2xl leading-none" aria-hidden="true"></i>
			</span>
			<h2 id="reset-password-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{i18n.t('users.reset.title')}
			</h2>
		</div>

		{#if pageState.modalErrorKey}
			<Alert class="mb-4">
				<p>{i18n.t(pageState.modalErrorKey)}</p>
			</Alert>
		{/if}

		<p id="reset-password-modal-description" class="text-lg leading-relaxed text-brand-ink">
			{i18n.t('users.reset.messagePrefix')}
			<strong class="font-bold">{pageState.actionTarget.username}</strong>?
			{i18n.t('users.reset.messageSuffix')}
		</p>

		<form
			method="POST"
			action="?/resetPassword"
			use:enhance={pageState.handleFormEnhance}
			class="mt-6 flex flex-row items-center justify-center gap-3"
		>
			<input type="hidden" name="id" value={pageState.actionTarget.id} />

			<Button type="submit" disabled={pageState.submitting} class="min-w-32 px-6 py-2.5 sm:px-6">
				<i class="bi bi-key text-lg leading-none" aria-hidden="true"></i>
				<span>
					{pageState.submitting ? i18n.t('common.saving') : i18n.t('common.confirm')}
				</span>
			</Button>

			<Button
				variant="secondary"
				onclick={pageState.closeModal}
				disabled={pageState.submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<span>{i18n.t('common.cancel')}</span>
			</Button>
		</form>
	{/if}
</Modal>

<!-- Delete User Confirmation Modal (Global Admin only) -->
{#if data.isGlobalAdminContext}
	<ConfirmDeleteModal
		open={pageState.modalMode === 'delete'}
		onclose={pageState.closeModal}
		title={i18n.t('users.delete.title')}
		titleId="delete-user-modal-title"
		descriptionId="delete-user-modal-description"
		recordId={pageState.actionTarget?.id ?? null}
		submitting={pageState.submitting}
		errorKey={pageState.modalErrorKey}
		onenhance={pageState.handleFormEnhance}
	>
		{#if pageState.actionTarget}
			{i18n.t('users.delete.messagePrefix')}
			<strong class="font-bold text-brand-ink">
				{pageState.actionTarget.username} ({pageState.actionTarget.fullName})
			</strong>?
			{i18n.t('users.delete.messageSuffix')}
		{/if}
	</ConfirmDeleteModal>
{/if}
