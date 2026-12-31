<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { MAX_REVIEW_COMMENT_LENGTH } from '../change-request-helpers.js';
	import type { ChangeRequestsState } from '../change-requests-state.svelte.js';

	interface Props {
		state: ChangeRequestsState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();
	const req = $derived(pageState.selectedRequest);
	const isOpen = $derived(
		(pageState.modalMode === 'approve' ||
			pageState.modalMode === 'reject' ||
			pageState.modalMode === 'cancel') &&
			req !== null
	);
	const isDanger = $derived(pageState.modalMode === 'reject' || pageState.modalMode === 'cancel');
	const actionPath = $derived(
		pageState.modalMode === 'approve'
			? '?/approve'
			: pageState.modalMode === 'reject'
				? '?/reject'
				: '?/cancel'
	);
</script>

<Modal
	open={isOpen}
	onclose={pageState.closeModal}
	role="alertdialog"
	variant={isDanger ? 'danger' : 'default'}
	maxWidth="lg"
	labelledBy="review-change-request-title"
	describedBy="review-change-request-desc"
	closeLabel={i18n.t('sidebar.close')}
>
	{#if req}
		<div class="mb-4 flex items-center gap-3">
			<span
				class="inline-flex size-12 shrink-0 items-center justify-center rounded-full {isDanger
					? 'bg-brand-error-bg text-brand-error-ink'
					: 'bg-brand-success-bg text-brand-success-ink'}"
			>
				<i
					class="bi {pageState.modalMode === 'approve'
						? 'bi-check-lg'
						: pageState.modalMode === 'reject'
							? 'bi-x-lg'
							: 'bi-slash-circle'} text-2xl leading-none"
					aria-hidden="true"
				></i>
			</span>
			<h2 id="review-change-request-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{#if pageState.modalMode === 'approve'}
					{i18n.t('changeRequests.review.approveTitle')}
				{:else if pageState.modalMode === 'reject'}
					{i18n.t('changeRequests.review.rejectTitle')}
				{:else}
					{i18n.t('changeRequests.review.cancelTitle')}
				{/if}
			</h2>
		</div>

		{#if pageState.modalErrorKey}
			<Alert class="mb-4">
				<p>{i18n.t(pageState.modalErrorKey)}</p>
			</Alert>
		{/if}

		<p id="review-change-request-desc" class="text-lg leading-relaxed text-brand-ink">
			{#if pageState.modalMode === 'approve'}
				{i18n.t('changeRequests.review.approveMessage')}
			{:else if pageState.modalMode === 'reject'}
				{i18n.t('changeRequests.review.rejectMessage')}
			{:else}
				{i18n.t('changeRequests.review.cancelMessage')}
			{/if}
			<strong class="font-bold">
				{i18n.t(`changeRequests.type.${req.requestType}`)}
				{#if req.targetPersonName}
					({req.targetPersonName})
				{/if}
			</strong>
		</p>

		<form
			method="POST"
			action={actionPath}
			use:enhance={pageState.handleFormEnhance}
			class="mt-5 flex flex-col gap-5"
		>
			<input type="hidden" name="id" value={req.id} />

			{#if pageState.modalMode === 'approve' || pageState.modalMode === 'reject'}
				<div class="flex flex-col gap-1.5">
					<label for="review-comment" class="text-base font-semibold text-brand-ink">
						{i18n.t('changeRequests.review.commentLabel')}
					</label>
					<textarea
						id="review-comment"
						name="comment"
						rows="3"
						bind:value={pageState.reviewComment}
						disabled={pageState.submitting}
						maxlength={MAX_REVIEW_COMMENT_LENGTH}
						placeholder={i18n.t('changeRequests.review.commentPlaceholder')}
						class={inputClasses('min-h-24 leading-relaxed')}></textarea>
				</div>
			{/if}

			<div class="flex flex-row items-center justify-center gap-3">
				<Button
					type="submit"
					variant={isDanger ? 'danger' : 'primary'}
					disabled={pageState.submitting}
					class="min-w-32 px-6 py-2.5 sm:px-6"
				>
					<span>
						{#if pageState.submitting}
							{i18n.t('common.saving')}
						{:else}
							{i18n.t('common.confirm')}
						{/if}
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
			</div>
		</form>
	{/if}
</Modal>
