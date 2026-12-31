<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { UsersState } from '../users-state.svelte.js';

	interface Props {
		state: UsersState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();

	async function copyPassword(): Promise<void> {
		if (!pageState.revealedPassword) return;
		try {
			await navigator.clipboard.writeText(pageState.revealedPassword.password);
			pageState.copiedPassword = true;
		} catch {
			pageState.copiedPassword = false;
		}
	}
</script>

<Modal
	open={pageState.modalMode === 'password-reveal' && pageState.revealedPassword !== null}
	onclose={pageState.closeModal}
	labelledBy="temp-password-modal-title"
	maxWidth="lg"
	closeLabel={i18n.t('sidebar.close')}
>
	{#if pageState.revealedPassword}
		<div class="mb-4 flex items-center gap-3">
			<span
				class="bg-brand-success-bg text-brand-success-ink inline-flex size-12 shrink-0 items-center justify-center rounded-full"
			>
				<i class="bi bi-key-fill text-2xl leading-none" aria-hidden="true"></i>
			</span>
			<h2 id="temp-password-modal-title" class="text-2xl leading-snug font-bold text-brand-ink">
				{pageState.revealedPassword.reason === 'reset'
					? i18n.t('users.tempPassword.resetTitle')
					: i18n.t('users.tempPassword.createdTitle')}
			</h2>
		</div>

		<p class="text-lg leading-relaxed text-brand-ink">
			{i18n.t('users.tempPassword.forUser')}
			<strong class="font-bold">{pageState.revealedPassword.username}</strong>
		</p>

		<div
			class="mt-4 flex flex-col gap-3 rounded-xl border-2 border-brand-primary bg-brand-surface p-4 sm:flex-row sm:items-center sm:justify-between"
		>
			<code class="font-mono text-xl font-bold tracking-wide break-all text-brand-ink select-all">
				{pageState.revealedPassword.password}
			</code>
			<Button
				variant="outline-primary"
				onclick={copyPassword}
				title={pageState.copiedPassword
					? i18n.t('users.tempPassword.copied')
					: i18n.t('users.tempPassword.copy')}
				class="shrink-0 sm:px-4"
			>
				<i
					class="bi {pageState.copiedPassword ? 'bi-check2' : 'bi-clipboard'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span>
					{pageState.copiedPassword
						? i18n.t('users.tempPassword.copied')
						: i18n.t('users.tempPassword.copy')}
				</span>
			</Button>
		</div>

		<div
			class="mt-4 flex items-start gap-3 rounded-xl border-2 border-brand-border bg-brand-card p-4 text-base leading-relaxed text-brand-muted"
		>
			<i
				class="bi bi-exclamation-circle-fill mt-0.5 shrink-0 text-xl text-brand-primary"
				aria-hidden="true"
			></i>
			<p>{i18n.t('users.tempPassword.warning')}</p>
		</div>

		<div class="mt-6 flex justify-center">
			<Button onclick={pageState.closeModal} class="min-w-36 px-6 py-2.5">
				<span>{i18n.t('users.tempPassword.done')}</span>
			</Button>
		</div>
	{/if}
</Modal>
