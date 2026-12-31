<script lang="ts">
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/ui/Alert.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import ChangeRequestDetailModal from './_components/ChangeRequestDetailModal.svelte';
	import ChangeRequestsTable from './_components/ChangeRequestsTable.svelte';
	import ReviewChangeRequestModal from './_components/ReviewChangeRequestModal.svelte';
	import { CHANGE_REQUEST_STATUSES, CHANGE_REQUEST_TYPES } from './change-request-helpers.js';
	import { ChangeRequestsState } from './change-requests-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();
	const pageState = new ChangeRequestsState();
</script>

<svelte:head>
	<title>{i18n.t('changeRequests.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<section
	aria-labelledby="change-requests-heading"
	class="mx-auto flex w-full max-w-6xl flex-col gap-6"
>
	<header class="rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6">
		<h1
			id="change-requests-heading"
			class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl"
		>
			{i18n.t('changeRequests.heading')}
		</h1>
		<p class="mt-1 text-base leading-relaxed text-brand-muted">
			{i18n.t('changeRequests.subtitle')}
		</p>
	</header>

	<!-- Filter Bar -->
	<form
		method="GET"
		action={resolve('/(app)/change-requests')}
		class="grid grid-cols-1 gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-xs sm:grid-cols-2 sm:p-5"
	>
		<input type="hidden" name="page" value="0" />
		<input type="hidden" name="size" value={data.pagination.size} />
		<input type="hidden" name="sort" value={data.pagination.sort} />

		<div class="flex flex-col gap-1.5">
			<label for="cr-status-filter" class="text-base font-semibold text-brand-ink">
				{i18n.t('changeRequests.filter.statusLabel')}
			</label>
			<select
				id="cr-status-filter"
				name="status"
				value={data.filters.status}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
				class={inputClasses('font-medium')}
			>
				<option value="ALL">{i18n.t('changeRequests.filter.allStatuses')}</option>
				{#each CHANGE_REQUEST_STATUSES as statusOption (statusOption)}
					<option value={statusOption}>{i18n.t(`changeRequests.status.${statusOption}`)}</option>
				{/each}
			</select>
		</div>

		<div class="flex flex-col gap-1.5">
			<label for="cr-type-filter" class="text-base font-semibold text-brand-ink">
				{i18n.t('changeRequests.filter.typeLabel')}
			</label>
			<select
				id="cr-type-filter"
				name="type"
				value={data.filters.type}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
				class={inputClasses('font-medium')}
			>
				<option value="ALL">{i18n.t('changeRequests.filter.allTypes')}</option>
				{#each CHANGE_REQUEST_TYPES as typeOption (typeOption)}
					<option value={typeOption}>{i18n.t(`changeRequests.type.${typeOption}`)}</option>
				{/each}
			</select>
		</div>
	</form>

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
	{:else if data.requests.length === 0}
		<div
			class="rounded-2xl border-2 border-brand-border bg-brand-card p-8 text-center text-lg leading-relaxed text-brand-muted"
		>
			<i class="bi bi-clipboard-check mb-3 block text-4xl text-brand-muted" aria-hidden="true"></i>
			<p>{i18n.t('changeRequests.empty')}</p>
		</div>
	{:else}
		<ChangeRequestsTable
			requests={data.requests}
			pagination={data.pagination}
			filters={data.filters}
			submitting={pageState.submitting}
			ondetail={pageState.openDetail}
			onapprove={pageState.openApprove}
			onreject={pageState.openReject}
			oncancel={pageState.openCancel}
		/>
	{/if}
</section>

<ChangeRequestDetailModal state={pageState} />

<ReviewChangeRequestModal state={pageState} />
