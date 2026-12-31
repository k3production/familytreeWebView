<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatDateTime } from '#lib/utils/format.js';
	import type { ChangeRequestsState } from '../change-requests-state.svelte.js';

	interface Props {
		state: ChangeRequestsState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();
	const req = $derived(pageState.selectedRequest);
</script>

<Modal
	open={pageState.modalMode === 'detail' && req !== null}
	onclose={pageState.closeModal}
	labelledBy="change-request-detail-title"
	closeLabel={i18n.t('sidebar.close')}
>
	{#if req}
		<div class="mb-5 flex items-start justify-between gap-4">
			<div>
				<h2 id="change-request-detail-title" class="text-2xl leading-snug font-bold text-brand-ink">
					{i18n.t('changeRequests.detail.title')}
				</h2>
				<p class="mt-1 text-base text-brand-muted">
					{i18n.t(`changeRequests.type.${req.requestType}`)} ·
					{i18n.t(`changeRequests.status.${req.status}`)}
				</p>
			</div>
			<Button
				variant="secondary"
				size="icon"
				onclick={pageState.closeModal}
				aria-label={i18n.t('sidebar.close')}
				title={i18n.t('sidebar.close')}
				class="shrink-0"
			>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
			</Button>
		</div>

		<dl
			class="grid grid-cols-1 gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4 text-base sm:grid-cols-2"
		>
			<div>
				<dt class="font-semibold text-brand-muted">{i18n.t('changeRequests.col.target')}</dt>
				<dd class="mt-0.5 text-lg font-semibold text-brand-ink">
					{req.targetPersonName ?? i18n.t('changeRequests.unknownPerson')}
				</dd>
			</div>

			{#if req.secondaryPersonName}
				<div>
					<dt class="font-semibold text-brand-muted">
						{i18n.t('changeRequests.detail.secondaryPerson')}
					</dt>
					<dd class="mt-0.5 text-lg font-semibold text-brand-ink">{req.secondaryPersonName}</dd>
				</div>
			{/if}

			<div>
				<dt class="font-semibold text-brand-muted">{i18n.t('changeRequests.col.requestedBy')}</dt>
				<dd class="mt-0.5 font-mono text-brand-ink">{req.requestedByUsername}</dd>
			</div>

			<div>
				<dt class="font-semibold text-brand-muted">{i18n.t('changeRequests.col.createdAt')}</dt>
				<dd class="mt-0.5 text-brand-ink">{formatDateTime(req.createdAt, i18n.locale)}</dd>
			</div>

			{#if req.reviewedByUsername}
				<div>
					<dt class="font-semibold text-brand-muted">
						{i18n.t('changeRequests.detail.reviewedBy')}
					</dt>
					<dd class="mt-0.5 font-mono text-brand-ink">{req.reviewedByUsername}</dd>
				</div>
			{/if}

			{#if req.reviewedAt}
				<div>
					<dt class="font-semibold text-brand-muted">
						{i18n.t('changeRequests.detail.reviewedAt')}
					</dt>
					<dd class="mt-0.5 text-brand-ink">{formatDateTime(req.reviewedAt, i18n.locale)}</dd>
				</div>
			{/if}
		</dl>

		{#if req.reviewComment}
			<div class="mt-4 rounded-xl border-2 border-brand-border bg-brand-card p-4">
				<h3 class="text-base font-semibold text-brand-muted">
					{i18n.t('changeRequests.detail.reviewComment')}
				</h3>
				<p class="mt-1 text-base leading-relaxed wrap-break-word text-brand-ink">
					{req.reviewComment}
				</p>
			</div>
		{/if}

		{#if req.hasStagedPhoto}
			<div class="mt-4 flex flex-col gap-2">
				<h3 class="text-base font-semibold text-brand-ink">
					{i18n.t('changeRequests.detail.stagedPhoto')}
				</h3>
				<img
					src="/change-requests/api/{req.id}/staged-photo"
					alt={i18n.t('changeRequests.detail.stagedPhotoAlt')}
					class="max-h-72 w-full rounded-xl border-2 border-brand-border bg-brand-surface object-contain"
				/>
			</div>
		{/if}

		{#if req.payloadEntries.length > 0}
			<div class="mt-4 flex flex-col gap-2">
				<h3 class="text-base font-semibold text-brand-ink">
					{i18n.t('changeRequests.detail.proposedFields')}
				</h3>
				<dl
					class="divide-y divide-brand-border rounded-xl border-2 border-brand-border bg-brand-card"
				>
					{#each req.payloadEntries as entry (entry.key)}
						<div class="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3 sm:gap-3">
							<dt class="font-mono text-base font-semibold text-brand-muted">{entry.key}</dt>
							<dd class="text-base wrap-break-word text-brand-ink sm:col-span-2">{entry.value}</dd>
						</div>
					{/each}
				</dl>
			</div>
		{/if}

		<div class="mt-6 flex flex-wrap items-center justify-center gap-3">
			{#if req.status === 'PENDING'}
				<Button onclick={() => pageState.openApprove(req)} class="min-w-32 px-5 py-2.5">
					<i class="bi bi-check-lg text-lg leading-none" aria-hidden="true"></i>
					<span>{i18n.t('changeRequests.action.approve')}</span>
				</Button>
				<Button
					variant="danger"
					onclick={() => pageState.openReject(req)}
					class="min-w-32 px-5 py-2.5"
				>
					<i class="bi bi-x-lg text-lg leading-none" aria-hidden="true"></i>
					<span>{i18n.t('changeRequests.action.reject')}</span>
				</Button>
			{/if}
			<Button variant="secondary" onclick={pageState.closeModal} class="min-w-32 px-5 py-2.5">
				<span>{i18n.t('sidebar.close')}</span>
			</Button>
		</div>
	{/if}
</Modal>
