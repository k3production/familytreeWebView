<script lang="ts">
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';
	import CleanupConfirmModal from './CleanupConfirmModal.svelte';
	import FailureRecoveryPanel from './FailureRecoveryPanel.svelte';
	import PersonDetailsSection from './PersonDetailsSection.svelte';
	import PersonPhotoCard from './PersonPhotoCard.svelte';
	import QuickAddPersonModal from './QuickAddPersonModal.svelte';
	import RelationshipsSection from './RelationshipsSection.svelte';

	interface Props {
		state: AddMemberState;
		debounceMs?: number;
		canManageUsers?: boolean;
		hasAnyFamily?: boolean;
		canCreateFamily?: boolean;
	}

	let {
		state: pageState,
		debounceMs = 250,
		canManageUsers = false,
		hasAnyFamily = true,
		canCreateFamily = false
	}: Props = $props();

	const i18n = getI18nContext();

	const isFormDisabled = $derived(
		pageState.saving || pageState.cleaningUp || !pageState.hasActiveFamily
	);

	const bannerErrorText = $derived.by(() => {
		if (pageState.bannerErrorKey) {
			return i18n.t(pageState.bannerErrorKey);
		}
		return pageState.bannerErrorMessage;
	});

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		await pageState.save();
	}
</script>

<section aria-labelledby="add-member-heading" class="mx-auto flex w-full max-w-6xl flex-col gap-6">
	<!-- Page Header -->
	<header class="rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6">
		<h1 id="add-member-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
			{i18n.t('people.add.heading')}
		</h1>
		<p class="mt-1 text-base leading-relaxed text-brand-muted">
			{i18n.t('people.add.subtitle')}
		</p>
	</header>

	{#if !pageState.hasActiveFamily}
		<Alert icon="bi-exclamation-triangle-fill">
			{#if !hasAnyFamily}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p>{i18n.t('common.noFamilyCreatedNotice')}</p>
					{#if canCreateFamily}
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
				<p>{i18n.t('people.add.familyRequiredNotice')}</p>
			{/if}
		</Alert>
	{/if}

	{#if pageState.bannerSuccessPersonName}
		<Alert
			variant="success"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissSuccessBanner}
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<p>
					{i18n.t('people.add.successBanner')}
					<strong class="font-bold">{pageState.bannerSuccessPersonName}</strong>
				</p>
				{#if canManageUsers && pageState.bannerSuccessPersonId}
					<a
						href="{resolve('/(app)/settings/users')}?new=1&personId={encodeURIComponent(
							pageState.bannerSuccessPersonId
						)}"
						class={linkButtonClasses({ variant: 'outline-primary', class: 'px-4 py-2' })}
					>
						<i class="bi bi-person-plus-fill text-lg leading-none" aria-hidden="true"></i>
						<span>{i18n.t('people.add.createUserAccount')}</span>
					</a>
				{/if}
			</div>
		</Alert>
	{/if}

	{#if bannerErrorText}
		<Alert
			icon="bi-exclamation-circle-fill"
			dismissible
			dismissLabel={i18n.t('sidebar.close')}
			ondismiss={pageState.dismissErrorBanner}
		>
			<p>{bannerErrorText}</p>
		</Alert>
	{/if}

	<FailureRecoveryPanel state={pageState} />

	<form onsubmit={handleSubmit} class="flex flex-col gap-6" novalidate>
		<!-- Top Section: Person Form (Left) + Photo (Right) -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<div class="lg:col-span-2">
				<PersonDetailsSection state={pageState} disabled={isFormDisabled} />
			</div>
			<div class="lg:col-span-1">
				<PersonPhotoCard state={pageState} disabled={isFormDisabled} />
			</div>
		</div>

		<!-- Relationships Section -->
		<RelationshipsSection state={pageState} disabled={isFormDisabled} {debounceMs} />

		<!-- Centered Cancel & Add Action Row -->
		<div class="flex flex-wrap items-center justify-center gap-3 pt-2">
			<Button
				variant="secondary"
				size="lg"
				onclick={pageState.requestCancel}
				disabled={pageState.saving || pageState.cleaningUp}
				class="min-w-36"
			>
				{i18n.t('common.cancel')}
			</Button>

			<Button type="submit" size="lg" disabled={!pageState.canSubmit} class="min-w-36">
				<i
					class="bi {pageState.saving ? 'bi-arrow-repeat' : 'bi-person-plus'} text-xl leading-none"
					aria-hidden="true"
				></i>
				<span>
					{pageState.saving
						? i18n.t('common.saving')
						: pageState.hasPartialFailure
							? i18n.t('people.add.action.retryPending')
							: i18n.t('people.add.action.save')}
				</span>
			</Button>
		</div>
	</form>
</section>

<QuickAddPersonModal state={pageState} />
<CleanupConfirmModal state={pageState} />
