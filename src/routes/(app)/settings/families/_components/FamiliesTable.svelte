<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatDateTime } from '#lib/utils/format.js';
	import type { FamilyPagination, ProjectedFamily } from '../+page.server.js';

	interface Props {
		families: ProjectedFamily[];
		pagination: FamilyPagination;
		isGlobalAdmin: boolean;
		onedit: (family: ProjectedFamily) => void;
		ondelete: (family: ProjectedFamily) => void;
	}

	let { families, pagination, isGlobalAdmin, onedit, ondelete }: Props = $props();

	const i18n = getI18nContext();

	const totalPagesDisplay = $derived(Math.max(1, pagination.totalPages));
	const currentPageDisplay = $derived(pagination.page + 1);
	const hasPreviousPage = $derived(!pagination.first && pagination.page > 0);
	const hasNextPage = $derived(!pagination.last && pagination.page + 1 < pagination.totalPages);

	function buildPageQuery(targetPage: number): string {
		const params = new URLSearchParams({
			page: String(Math.max(0, targetPage)),
			size: String(pagination.size),
			sort: pagination.sort
		});
		return params.toString();
	}
</script>

<div
	aria-label={i18n.t('families.listLabel')}
	class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
>
	<!-- Desktop column headers -->
	<div
		aria-hidden="true"
		class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
	>
		<div class="lg:col-span-1">{i18n.t('families.col.id')}</div>
		<div class="lg:col-span-3">{i18n.t('families.col.name')}</div>
		<div class="lg:col-span-4">{i18n.t('families.col.description')}</div>
		<div class="lg:col-span-2">{i18n.t('families.col.updatedAt')}</div>
		<div class="text-right lg:col-span-2">{i18n.t('families.col.actions')}</div>
	</div>

	<ul class="divide-y divide-brand-border">
		{#each families as family (family.id)}
			<li
				class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed odd:bg-brand-card even:bg-brand-surface sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="flex flex-col lg:col-span-1">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('families.col.id')}
					</span>
					<span class="font-mono text-base font-semibold text-brand-ink">{family.id}</span>
				</div>

				<div class="flex flex-col lg:col-span-3">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('families.col.name')}
					</span>
					<span class="font-semibold wrap-break-word text-brand-ink">{family.name}</span>
				</div>

				<div class="flex flex-col md:col-span-2 lg:col-span-4">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('families.col.description')}
					</span>
					{#if family.description}
						<span class="text-base wrap-break-word text-brand-ink">{family.description}</span>
					{:else}
						<span class="text-base text-brand-muted italic">
							{i18n.t('families.noDescription')}
						</span>
					{/if}
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('families.col.updatedAt')}
					</span>
					<span class="text-base text-brand-muted">
						{formatDateTime(family.updatedAt, i18n.locale)}
					</span>
				</div>

				<!-- Row Edit & Delete Actions -->
				<div
					class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
				>
					<Button
						variant="outline-primary"
						onclick={() => onedit(family)}
						title={i18n.t('families.action.edit')}
						class="sm:px-3"
					>
						<i class="bi bi-pencil-square text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
							{i18n.t('families.action.edit')}
						</span>
					</Button>

					<Button
						variant="danger-outline"
						disabled={!isGlobalAdmin}
						onclick={() => ondelete(family)}
						title={i18n.t('families.action.delete')}
						class="sm:px-3"
					>
						<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
							{i18n.t('families.action.delete')}
						</span>
					</Button>
				</div>
			</li>
		{/each}
	</ul>
</div>

{#if pagination.totalPages > 1}
	<nav
		aria-label={i18n.t('families.pagination.navLabel')}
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
					href="{resolve('/(app)/settings/families')}?{buildPageQuery(pagination.page - 1)}"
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
					href="{resolve('/(app)/settings/families')}?{buildPageQuery(pagination.page + 1)}"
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
