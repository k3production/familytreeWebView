<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Snippet } from 'svelte';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';

	interface Props {
		open: boolean;
		onclose: () => void;
		title: string;
		titleId: string;
		descriptionId: string;
		recordId: number | string | null;
		action?: string;
		submitting: boolean;
		errorKey?: TranslationKey | null;
		onenhance: SubmitFunction;
		children: Snippet;
	}

	let {
		open,
		onclose,
		title,
		titleId,
		descriptionId,
		recordId,
		action = '?/delete',
		submitting,
		errorKey = null,
		onenhance,
		children
	}: Props = $props();

	const i18n = getI18nContext();
</script>

<Modal
	open={open && recordId !== null}
	{onclose}
	role="alertdialog"
	variant="danger"
	maxWidth="lg"
	labelledBy={titleId}
	describedBy={descriptionId}
	closeLabel={i18n.t('sidebar.close')}
>
	{#if recordId !== null}
		<div class="mb-4 flex items-center gap-3">
			<span
				class="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-error-bg text-brand-error-ink"
			>
				<i class="bi bi-exclamation-triangle-fill text-2xl leading-none" aria-hidden="true"></i>
			</span>
			<h2 id={titleId} class="text-2xl leading-snug font-bold text-brand-ink">
				{title}
			</h2>
		</div>

		{#if errorKey}
			<Alert class="mb-4">
				<p>{i18n.t(errorKey)}</p>
			</Alert>
		{/if}

		<p id={descriptionId} class="text-lg leading-relaxed text-brand-ink">
			{@render children()}
		</p>

		<form
			method="POST"
			{action}
			use:enhance={onenhance}
			class="mt-6 flex flex-row items-center justify-center gap-3"
		>
			<input type="hidden" name="id" value={recordId} />

			<Button
				type="submit"
				variant="danger"
				disabled={submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
				<span>
					{submitting ? i18n.t('common.deleting') : i18n.t('common.confirm')}
				</span>
			</Button>

			<Button
				variant="secondary"
				onclick={onclose}
				disabled={submitting}
				class="min-w-32 px-6 py-2.5 sm:px-6"
			>
				<span>{i18n.t('common.cancel')}</span>
			</Button>
		</form>
	{/if}
</Modal>
