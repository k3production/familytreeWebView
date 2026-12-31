<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';

	interface Props {
		open: boolean;
		submitting?: boolean;
		oncancel: () => void;
		onconfirm: () => void;
	}

	let { open, submitting = false, oncancel, onconfirm }: Props = $props();

	const i18n = getI18nContext();
</script>

<Modal
	{open}
	onclose={() => {
		if (!submitting) oncancel();
	}}
	role="alertdialog"
	variant="danger"
	labelledBy="import-confirm-title"
	describedBy="import-confirm-description"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex items-start gap-3">
		<i
			class="bi bi-exclamation-triangle-fill mt-0.5 shrink-0 text-2xl leading-none text-brand-error-ink"
			aria-hidden="true"
		></i>
		<div class="min-w-0">
			<h2 id="import-confirm-title" class="text-xl leading-snug font-bold text-brand-error-ink">
				{i18n.t('import.confirm.title')}
			</h2>
			<p id="import-confirm-description" class="mt-2 text-base leading-relaxed text-brand-ink">
				{i18n.t('import.confirm.lead')}
			</p>
		</div>
	</div>

	<ul class="mt-4 list-disc space-y-2.5 pl-6 text-base leading-relaxed text-brand-ink">
		<li class="font-semibold text-brand-error-ink">{i18n.t('import.confirm.backup')}</li>
		<li>{i18n.t('import.confirm.removed')}</li>
		<li>{i18n.t('import.confirm.globalKept')}</li>
		<li>{i18n.t('import.confirm.usersKept')}</li>
		<li>{i18n.t('import.confirm.rollbackNote')}</li>
	</ul>

	<div class="mt-6 flex flex-wrap items-center justify-center gap-3">
		<Button variant="secondary" size="lg" onclick={oncancel} disabled={submitting} class="min-w-36">
			{i18n.t('common.cancel')}
		</Button>
		<Button variant="danger" size="lg" onclick={onconfirm} disabled={submitting} class="min-w-44">
			<i
				class="bi {submitting ? 'bi-arrow-repeat' : 'bi-upload'} text-lg leading-none"
				aria-hidden="true"
			></i>
			<span>
				{submitting ? i18n.t('import.action.submitting') : i18n.t('import.confirm.confirmButton')}
			</span>
		</Button>
	</div>
</Modal>
