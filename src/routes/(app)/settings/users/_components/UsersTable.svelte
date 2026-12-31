<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedUser, UserPagination } from '../+page.server.js';

	interface Props {
		users: ProjectedUser[];
		pagination: UserPagination;
		isGlobalAdmin: boolean;
		submitting: boolean;
		onedit: (user: ProjectedUser) => void;
		onreset: (user: ProjectedUser) => void;
		ondisable: (user: ProjectedUser) => void;
		ondelete: (user: ProjectedUser) => void;
		onenhance: SubmitFunction;
	}

	let {
		users,
		pagination,
		isGlobalAdmin,
		submitting,
		onedit,
		onreset,
		ondisable,
		ondelete,
		onenhance
	}: Props = $props();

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
	aria-label={i18n.t('users.listLabel')}
	class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
>
	<!-- Desktop column headers -->
	<div
		aria-hidden="true"
		class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
	>
		<div class="lg:col-span-2">{i18n.t('users.col.username')}</div>
		<div class="lg:col-span-2">{i18n.t('users.col.fullName')}</div>
		<div class="lg:col-span-2">{i18n.t('users.col.role')}</div>
		<div class="lg:col-span-2">{i18n.t('users.col.person')}</div>
		<div class="lg:col-span-2">{i18n.t('users.col.status')}</div>
		<div class="text-right lg:col-span-2">{i18n.t('users.col.actions')}</div>
	</div>

	<ul class="divide-y divide-brand-border">
		{#each users as user (user.id)}
			<li
				class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed odd:bg-brand-card even:bg-brand-surface sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('users.col.username')}
					</span>
					<span class="font-mono text-base font-semibold wrap-break-word text-brand-ink">
						{user.username}
					</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('users.col.fullName')}
					</span>
					<span class="font-semibold wrap-break-word text-brand-ink">{user.fullName}</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('users.col.role')}
					</span>
					<span
						class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-ink"
					>
						<i
							class="bi {user.role === 'ADMIN'
								? 'bi-shield-lock-fill'
								: user.role === 'FAMILY_ADMIN'
									? 'bi-person-badge-fill'
									: 'bi-person-fill'} text-brand-primary"
							aria-hidden="true"
						></i>
						<span>{i18n.t(`users.role.${user.role}`)}</span>
					</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('users.col.person')}
					</span>
					{#if user.personName}
						<span class="text-base wrap-break-word text-brand-ink">{user.personName}</span>
					{:else}
						<span class="text-base text-brand-muted italic">{i18n.t('users.noPerson')}</span>
					{/if}
				</div>

				<div class="flex flex-col gap-1.5 lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('users.col.status')}
					</span>
					<div class="flex flex-wrap gap-1.5">
						{#if user.enabled}
							<span
								class="border-brand-success-border bg-brand-success-bg text-brand-success-ink inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-base font-semibold"
							>
								<i class="bi bi-check-circle-fill text-sm" aria-hidden="true"></i>
								<span>{i18n.t('users.status.active')}</span>
							</span>
						{:else}
							<span
								class="inline-flex items-center gap-1.5 rounded-lg border border-brand-error-border bg-brand-error-bg px-2.5 py-0.5 text-base font-semibold text-brand-error-ink"
							>
								<i class="bi bi-slash-circle-fill text-sm" aria-hidden="true"></i>
								<span>{i18n.t('users.status.disabled')}</span>
							</span>
						{/if}

						{#if user.locked}
							<span
								class="inline-flex items-center gap-1.5 rounded-lg border border-brand-error-border bg-brand-error-bg px-2.5 py-0.5 text-base font-semibold text-brand-error-ink"
							>
								<i class="bi bi-lock-fill text-sm" aria-hidden="true"></i>
								<span>{i18n.t('users.status.locked')}</span>
							</span>
						{/if}

						{#if user.mustChangePassword}
							<span
								class="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-surface px-2.5 py-0.5 text-base font-medium text-brand-ink"
							>
								<i class="bi bi-key text-sm text-brand-primary" aria-hidden="true"></i>
								<span>{i18n.t('users.status.mustChangePassword')}</span>
							</span>
						{/if}
					</div>
				</div>

				<!-- Row Actions -->
				<div
					class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
				>
					{#if user.canManage}
						<Button
							variant="outline-primary"
							disabled={submitting}
							onclick={() => onedit(user)}
							title={i18n.t('users.action.edit')}
							class="sm:px-3"
						>
							<i class="bi bi-pencil-square text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only lg:sr-only">{i18n.t('users.action.edit')}</span>
						</Button>

						<Button
							variant="secondary"
							disabled={submitting}
							onclick={() => onreset(user)}
							title={i18n.t('users.action.resetPassword')}
							class="sm:px-3"
						>
							<i class="bi bi-key text-lg leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only lg:sr-only">
								{i18n.t('users.action.resetPassword')}
							</span>
						</Button>

						{#if user.enabled}
							<Button
								variant="secondary"
								disabled={submitting}
								onclick={() => ondisable(user)}
								title={i18n.t('users.action.disable')}
								class="sm:px-3"
							>
								<i class="bi bi-person-slash text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only">
									{i18n.t('users.action.disable')}
								</span>
							</Button>
						{:else}
							<form method="POST" action="?/toggleEnabled" use:enhance={onenhance}>
								<input type="hidden" name="id" value={user.id} />
								<input type="hidden" name="enabled" value="true" />
								<Button
									type="submit"
									variant="outline-primary"
									disabled={submitting}
									title={i18n.t('users.action.enable')}
									class="sm:px-3"
								>
									<i class="bi bi-person-check text-lg leading-none" aria-hidden="true"></i>
									<span class="sr-only sm:not-sr-only lg:sr-only">
										{i18n.t('users.action.enable')}
									</span>
								</Button>
							</form>
						{/if}

						{#if user.locked}
							<form method="POST" action="?/unlock" use:enhance={onenhance}>
								<input type="hidden" name="id" value={user.id} />
								<Button
									type="submit"
									variant="outline-primary"
									disabled={submitting}
									title={i18n.t('users.action.unlock')}
									class="sm:px-3"
								>
									<i class="bi bi-unlock text-lg leading-none" aria-hidden="true"></i>
									<span class="sr-only sm:not-sr-only lg:sr-only">
										{i18n.t('users.action.unlock')}
									</span>
								</Button>
							</form>
						{/if}

						{#if isGlobalAdmin}
							<Button
								variant="danger-outline"
								disabled={submitting}
								onclick={() => ondelete(user)}
								title={i18n.t('users.action.delete')}
								class="sm:px-3"
							>
								<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
								<span class="sr-only sm:not-sr-only lg:sr-only">
									{i18n.t('users.action.delete')}
								</span>
							</Button>
						{/if}
					{:else}
						<span class="text-base text-brand-muted italic">{i18n.t('users.readOnlyAccount')}</span>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</div>

{#if pagination.totalPages > 1}
	<nav
		aria-label={i18n.t('users.pagination.navLabel')}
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
					href="{resolve('/(app)/settings/users')}?{buildPageQuery(pagination.page - 1)}"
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
					href="{resolve('/(app)/settings/users')}?{buildPageQuery(pagination.page + 1)}"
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
