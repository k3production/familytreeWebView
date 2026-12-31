<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatDateTime } from '#lib/utils/format.js';
	import type {
		ChangeRequestFilters,
		ChangeRequestPagination,
		ProjectedChangeRequest
	} from '../+page.server.js';

	interface Props {
		requests: ProjectedChangeRequest[];
		pagination: ChangeRequestPagination;
		filters: ChangeRequestFilters;
		submitting: boolean;
		ondetail: (req: ProjectedChangeRequest) => void;
		onapprove: (req: ProjectedChangeRequest) => void;
		onreject: (req: ProjectedChangeRequest) => void;
		oncancel: (req: ProjectedChangeRequest) => void;
	}

	let {
		requests,
		pagination,
		filters,
		submitting,
		ondetail,
		onapprove,
		onreject,
		oncancel
	}: Props = $props();

	const i18n = getI18nContext();

	const totalPagesDisplay = $derived(Math.max(1, pagination.totalPages));
	const currentPageDisplay = $derived(pagination.page + 1);
	const hasPreviousPage = $derived(!pagination.first && pagination.page > 0);
	const hasNextPage = $derived(!pagination.last && pagination.page + 1 < pagination.totalPages);

	function buildPageQuery(targetPage: number): string {
		const params = new URLSearchParams({
			status: filters.status,
			...(filters.type !== 'ALL' ? { type: filters.type } : {}),
			page: String(Math.max(0, targetPage)),
			size: String(pagination.size),
			sort: pagination.sort
		});
		return params.toString();
	}

	function formatTarget(req: ProjectedChangeRequest): string {
		if (req.targetPersonName && req.secondaryPersonName) {
			return `${req.targetPersonName} ↔ ${req.secondaryPersonName}`;
		}
		return (
			req.targetPersonName ?? req.secondaryPersonName ?? i18n.t('changeRequests.unknownPerson')
		);
	}
</script>

<div
	aria-label={i18n.t('changeRequests.listLabel')}
	class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
>
	<!-- Desktop column headers -->
	<div
		aria-hidden="true"
		class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
	>
		<div class="lg:col-span-2">{i18n.t('changeRequests.col.type')}</div>
		<div class="lg:col-span-3">{i18n.t('changeRequests.col.target')}</div>
		<div class="lg:col-span-2">{i18n.t('changeRequests.col.requestedBy')}</div>
		<div class="lg:col-span-2">{i18n.t('changeRequests.col.status')}</div>
		<div class="lg:col-span-1">{i18n.t('changeRequests.col.createdAt')}</div>
		<div class="text-right lg:col-span-2">{i18n.t('changeRequests.col.actions')}</div>
	</div>

	<ul class="divide-y divide-brand-border">
		{#each requests as req (req.id)}
			{@const isPending = req.status === 'PENDING'}
			<li
				class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed odd:bg-brand-card even:bg-brand-surface sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('changeRequests.col.type')}
					</span>
					<span
						class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-ink"
					>
						<span>{i18n.t(`changeRequests.type.${req.requestType}`)}</span>
					</span>
				</div>

				<div class="flex flex-col lg:col-span-3">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('changeRequests.col.target')}
					</span>
					<span class="font-semibold wrap-break-word text-brand-ink">{formatTarget(req)}</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('changeRequests.col.requestedBy')}
					</span>
					<span class="font-mono text-base wrap-break-word text-brand-ink">
						{req.requestedByUsername}
					</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('changeRequests.col.status')}
					</span>
					{#if req.status === 'PENDING'}
						<span
							class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-primary bg-brand-surface px-2.5 py-0.5 text-base font-semibold text-brand-primary"
						>
							<i class="bi bi-hourglass-split text-sm" aria-hidden="true"></i>
							<span>{i18n.t('changeRequests.status.PENDING')}</span>
						</span>
					{:else if req.status === 'APPROVED'}
						<span
							class="border-brand-success-border bg-brand-success-bg text-brand-success-ink inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-base font-semibold"
						>
							<i class="bi bi-check-circle-fill text-sm" aria-hidden="true"></i>
							<span>{i18n.t('changeRequests.status.APPROVED')}</span>
						</span>
					{:else if req.status === 'REJECTED'}
						<span
							class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-error-border bg-brand-error-bg px-2.5 py-0.5 text-base font-semibold text-brand-error-ink"
						>
							<i class="bi bi-x-circle-fill text-sm" aria-hidden="true"></i>
							<span>{i18n.t('changeRequests.status.REJECTED')}</span>
						</span>
					{:else}
						<span
							class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-surface px-2.5 py-0.5 text-base font-semibold text-brand-muted"
						>
							<i class="bi bi-slash-circle text-sm" aria-hidden="true"></i>
							<span>{i18n.t('changeRequests.status.CANCELLED')}</span>
						</span>
					{/if}
				</div>

				<div class="flex flex-col lg:col-span-1">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('changeRequests.col.createdAt')}
					</span>
					<span class="text-base text-brand-muted">
						{formatDateTime(req.createdAt, i18n.locale)}
					</span>
				</div>

				<div
					class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
				>
					<Button
						variant="secondary"
						disabled={submitting}
						onclick={() => ondetail(req)}
						title={i18n.t('changeRequests.action.details')}
						class="sm:px-3"
					>
						<i class="bi bi-eye text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only lg:sr-only">
							{i18n.t('changeRequests.action.details')}
						</span>
					</Button>

					{#if isPending}
						<Button
							variant="outline-primary"
							disabled={submitting}
							onclick={() => onapprove(req)}
							title={i18n.t('changeRequests.action.approve')}
							class="sm:px-3"
						>
							<i class="bi bi-check-lg text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only lg:sr-only">
								{i18n.t('changeRequests.action.approve')}
							</span>
						</Button>

						<Button
							variant="danger-outline"
							disabled={submitting}
							onclick={() => onreject(req)}
							title={i18n.t('changeRequests.action.reject')}
							class="sm:px-3"
						>
							<i class="bi bi-x-lg text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only lg:sr-only">
								{i18n.t('changeRequests.action.reject')}
							</span>
						</Button>

						<Button
							variant="secondary"
							disabled={submitting}
							onclick={() => oncancel(req)}
							title={i18n.t('changeRequests.action.cancel')}
							class="sm:px-3"
						>
							<i class="bi bi-slash-circle text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only lg:sr-only">
								{i18n.t('changeRequests.action.cancel')}
							</span>
						</Button>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</div>

{#if pagination.totalPages > 1}
	<nav
		aria-label={i18n.t('changeRequests.pagination.navLabel')}
		class="flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-brand-border bg-brand-card px-5 py-4 sm:flex-row sm:px-6"
	>
		<p class="text-base font-medium text-brand-muted">
			{i18n.t('families.pagination.pageLabel')}
			<strong class="font-semibold text-brand-ink">{currentPageDisplay}</strong>
			{i18n.t('families.pagination.ofLabel')}
			<strong class="font-semibold text-brand-ink">{totalPagesDisplay}</strong>
			({pagination.totalElements}
			{i18n.t('families.pagination.totalLabel')})
		</p>

		<div class="flex items-center gap-3">
			{#if hasPreviousPage}
				<a
					href="{resolve('/(app)/change-requests')}?{buildPageQuery(pagination.page - 1)}"
					title={i18n.t('common.previous')}
					class={linkButtonClasses({ variant: 'secondary', class: 'px-4' })}
				>
					<i class="bi bi-chevron-left text-base leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('common.previous')}</span>
				</a>
			{:else}
				<span
					aria-disabled="true"
					class="inline-flex min-h-12 min-w-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-muted opacity-50"
				>
					<i class="bi bi-chevron-left text-base leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('common.previous')}</span>
				</span>
			{/if}

			{#if hasNextPage}
				<a
					href="{resolve('/(app)/change-requests')}?{buildPageQuery(pagination.page + 1)}"
					title={i18n.t('common.next')}
					class={linkButtonClasses({ variant: 'secondary', class: 'px-4' })}
				>
					<span class="sr-only sm:not-sr-only">{i18n.t('common.next')}</span>
					<i class="bi bi-chevron-right text-base leading-none" aria-hidden="true"></i>
				</a>
			{:else}
				<span
					aria-disabled="true"
					class="inline-flex min-h-12 min-w-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-4 py-2 text-base font-semibold text-brand-muted opacity-50"
				>
					<span class="sr-only sm:not-sr-only">{i18n.t('common.next')}</span>
					<i class="bi bi-chevron-right text-base leading-none" aria-hidden="true"></i>
				</span>
			{/if}
		</div>
	</nav>
{/if}
