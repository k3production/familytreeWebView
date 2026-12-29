<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';

	interface Props {
		state: AddMemberState;
	}

	let { state: pageState }: Props = $props();

	const i18n = getI18nContext();
</script>

{#if pageState.hasPartialFailure || pageState.cleanupFailures.length > 0}
	<Alert icon="bi-exclamation-triangle-fill" class="rounded-2xl p-5 shadow-xs">
		<div class="flex flex-col gap-3">
			{#if pageState.hasPartialFailure}
				<div>
					<h2 class="text-xl font-bold">{i18n.t('people.add.recovery.title')}</h2>
					<p class="mt-1 text-base leading-relaxed">
						{i18n.t('people.add.recovery.description')}
					</p>
				</div>

				{#if pageState.hasCreatedRecords}
					<div
						class="rounded-xl border border-brand-error-border/40 bg-brand-card p-3 text-brand-ink"
					>
						<p class="font-semibold">{i18n.t('people.add.recovery.createdSummary')}</p>
						<ul class="mt-1 list-disc space-y-1 pl-5 text-base">
							{#if pageState.createdMainPersonId !== null}
								<li>
									{i18n.t('people.add.recovery.mainPersonCreated')} (#{pageState.createdMainPersonId})
								</li>
							{/if}
							{#if pageState.uploadedPhotoId !== null}
								<li>
									{i18n.t('people.add.recovery.photoUploaded')} (#{pageState.uploadedPhotoId})
								</li>
							{/if}
							{#if pageState.totalCreatedRelationshipsCount > 0}
								<li>
									{i18n.t('people.add.recovery.relationshipsCreated')}: {pageState.totalCreatedRelationshipsCount}
								</li>
							{/if}
							{#if pageState.quickAddedPersons.length > 0}
								<li>
									{i18n.t('people.add.recovery.quickAddedCreated')}: {pageState.quickAddedPersons
										.length}
								</li>
							{/if}
						</ul>
					</div>
				{/if}
			{/if}

			{#if pageState.cleanupFailures.length > 0}
				<div
					class="rounded-xl border border-brand-error-border bg-brand-card p-3 text-brand-error-ink"
				>
					<p class="font-semibold">{i18n.t('people.add.discard.partialFailure')}</p>
					<ul class="mt-1 list-disc space-y-1 pl-5 text-base">
						{#each pageState.cleanupFailures as item (item)}
							<li>{item}</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if pageState.hasCreatedRecords}
				<div class="flex flex-wrap gap-3 pt-1">
					<Button onclick={pageState.save} disabled={pageState.saving || pageState.cleaningUp}>
						<i class="bi bi-arrow-repeat text-lg leading-none" aria-hidden="true"></i>
						<span>
							{pageState.saving
								? i18n.t('common.saving')
								: i18n.t('people.add.action.retryPending')}
						</span>
					</Button>

					<Button
						variant="danger-outline"
						onclick={pageState.openDiscardModal}
						disabled={pageState.saving || pageState.cleaningUp}
					>
						<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
						<span>{i18n.t('people.add.action.discardCreated')}</span>
					</Button>
				</div>
			{/if}
		</div>
	</Alert>
{/if}
