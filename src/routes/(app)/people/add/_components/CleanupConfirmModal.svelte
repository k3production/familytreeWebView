<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';

	interface Props {
		state: AddMemberState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();
</script>

<!-- Discard Created Records Confirmation Modal -->
<Modal
	open={pageState.discardModalOpen}
	onclose={pageState.closeDiscardModal}
	role="alertdialog"
	variant="danger"
	maxWidth="lg"
	labelledBy="discard-created-title"
	describedBy="discard-created-desc"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div>
			<h2 id="discard-created-title" class="text-2xl font-bold text-brand-error-ink">
				{i18n.t('people.add.discard.title')}
			</h2>
			<p id="discard-created-desc" class="mt-2 text-base leading-relaxed text-brand-ink">
				{i18n.t('people.add.discard.description')}
			</p>
		</div>

		<div class="flex flex-wrap items-center justify-center gap-3">
			<Button
				variant="secondary"
				onclick={pageState.closeDiscardModal}
				disabled={pageState.cleaningUp}
			>
				{i18n.t('common.cancel')}
			</Button>
			<Button
				variant="danger"
				onclick={pageState.discardCreatedRecords}
				disabled={pageState.cleaningUp}
			>
				{pageState.cleaningUp
					? i18n.t('people.add.discard.inProgress')
					: i18n.t('people.add.discard.confirm')}
			</Button>
		</div>
	</div>
</Modal>

<!-- Cancel Cleanup Confirmation Modal -->
<Modal
	open={pageState.cancelCleanupModalOpen}
	onclose={pageState.closeCancelCleanupModal}
	role="alertdialog"
	variant="danger"
	maxWidth="lg"
	labelledBy="cancel-cleanup-title"
	describedBy="cancel-cleanup-desc"
	closeLabel={i18n.t('sidebar.close')}
>
	<div class="flex flex-col gap-5">
		<div>
			<h2 id="cancel-cleanup-title" class="text-2xl font-bold text-brand-ink">
				{i18n.t('people.add.cancelCleanup.title')}
			</h2>
			<p id="cancel-cleanup-desc" class="mt-2 text-base leading-relaxed text-brand-ink">
				{i18n.t('people.add.cancelCleanup.description')}
			</p>
			{#if pageState.quickAddedPersons.length > 0}
				<ul class="mt-2 list-disc space-y-1 pl-5 text-base text-brand-muted">
					{#each pageState.quickAddedPersons as person (person.id)}
						<li>{person.fullName} (#{person.id})</li>
					{/each}
				</ul>
			{/if}
		</div>

		<div class="flex flex-wrap items-center justify-center gap-3">
			<Button
				variant="secondary"
				onclick={pageState.closeCancelCleanupModal}
				disabled={pageState.cleaningUp}
			>
				{i18n.t('people.add.cancelCleanup.stay')}
			</Button>
			<Button
				variant="outline-primary"
				onclick={pageState.confirmCancelKeepRecords}
				disabled={pageState.cleaningUp}
			>
				{i18n.t('people.add.cancelCleanup.keepAndLeave')}
			</Button>
			<Button
				variant="danger"
				onclick={pageState.confirmCancelWithCleanup}
				disabled={pageState.cleaningUp}
			>
				{pageState.cleaningUp
					? i18n.t('people.add.discard.inProgress')
					: i18n.t('people.add.cancelCleanup.deleteAndLeave')}
			</Button>
		</div>
	</div>
</Modal>
