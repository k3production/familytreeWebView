<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PartnershipStatus } from '#lib/types/api.js';
	import type { ProjectedPersonSummary } from '#lib/types/people.js';
	import type { AddMemberState, RelationshipRow } from '../add-member-state.svelte.js';
	import FlexibleDateInput from './FlexibleDateInput.svelte';
	import PersonSearchCombobox from './PersonSearchCombobox.svelte';

	interface Props {
		state: AddMemberState;
		disabled: boolean;
		debounceMs?: number;
	}

	let { state: pageState, disabled, debounceMs = 250 }: Props = $props();

	const i18n = getI18nContext();

	function rowErrorText(row: RelationshipRow): string | null {
		if (row.errorKey) {
			return i18n.t(row.errorKey);
		}
		return row.errorMessage;
	}
</script>

{#snippet statusBadge(status: RelationshipRow['stepStatus'])}
	{#if status === 'succeeded'}
		<span
			class="inline-flex items-center gap-1 rounded-lg border-2 border-brand-primary bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-primary"
		>
			<i class="bi bi-check-circle-fill" aria-hidden="true"></i>
			{i18n.t('people.add.rel.stepSaved')}
		</span>
	{:else if status === 'failed'}
		<span
			class="inline-flex items-center gap-1 rounded-lg border-2 border-brand-error-border bg-brand-error-bg px-2.5 py-1 text-base font-semibold text-brand-error-ink"
		>
			<i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i>
			{i18n.t('people.add.rel.stepFailed')}
		</span>
	{:else if status === 'pending'}
		<span
			class="inline-flex items-center gap-1 rounded-lg border-2 border-brand-border bg-brand-surface px-2.5 py-1 text-base font-semibold text-brand-muted"
		>
			{i18n.t('people.add.rel.stepPending')}
		</span>
	{/if}
{/snippet}

<div
	class="flex flex-col gap-6 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
>
	<h2 class="text-xl font-bold text-brand-ink">
		{i18n.t('people.add.section.relationships')}
	</h2>

	<!-- Parents Table -->
	<section aria-labelledby="parents-table-heading" class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h3 id="parents-table-heading" class="text-lg font-bold text-brand-ink">
				{i18n.t('people.add.rel.parentsTitle')}
			</h3>
			<Button variant="outline-primary" onclick={() => pageState.addRow('parent')} {disabled}>
				<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
				<span>{i18n.t('people.add.rel.addParentRow')}</span>
			</Button>
		</div>

		<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
			{#each pageState.parentRows as row, idx (row.rowId)}
				{@const rowLocked = disabled || row.createdRelationshipId !== null}
				{@const err = rowErrorText(row)}
				<div
					class="flex flex-col gap-3 border-b border-brand-border p-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface sm:flex-row sm:items-start"
				>
					<div class="min-w-0 flex-1">
						<PersonSearchCombobox
							id="parent-search-{idx}"
							role="parent"
							rowId={row.rowId}
							selectedPerson={row.selectedPerson}
							isQuickAdded={row.selectedPerson
								? pageState.isQuickAddedPerson(row.selectedPerson.id)
								: false}
							disabled={rowLocked}
							state={pageState}
							{debounceMs}
							onselect={(person: ProjectedPersonSummary | null) =>
								pageState.selectPersonForRow('parent', row.rowId, person)}
							onopenQuickAdd={(q: string) => pageState.openQuickAddModal('parent', row.rowId, q)}
						/>
						{#if err}
							<p role="alert" class="mt-1.5 text-base font-medium text-brand-error-ink">
								{err}
							</p>
						{/if}
					</div>

					<div class="flex shrink-0 items-center justify-end gap-2">
						{@render statusBadge(row.stepStatus)}
						<Button
							variant="danger-outline"
							size="icon"
							disabled={rowLocked}
							onclick={() => pageState.removeRow('parent', row.rowId)}
							aria-label={i18n.t('people.add.rel.removeRow')}
							title={i18n.t('people.add.rel.removeRow')}
						>
							<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
						</Button>
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- Children Table -->
	<section aria-labelledby="children-table-heading" class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h3 id="children-table-heading" class="text-lg font-bold text-brand-ink">
				{i18n.t('people.add.rel.childrenTitle')}
			</h3>
			<Button variant="outline-primary" onclick={() => pageState.addRow('child')} {disabled}>
				<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
				<span>{i18n.t('people.add.rel.addChildRow')}</span>
			</Button>
		</div>

		<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
			{#each pageState.childRows as row, idx (row.rowId)}
				{@const rowLocked = disabled || row.createdRelationshipId !== null}
				{@const err = rowErrorText(row)}
				<div
					class="flex flex-col gap-3 border-b border-brand-border p-3 last:border-b-0 odd:bg-brand-card even:bg-brand-surface sm:flex-row sm:items-start"
				>
					<div class="min-w-0 flex-1">
						<PersonSearchCombobox
							id="child-search-{idx}"
							role="child"
							rowId={row.rowId}
							selectedPerson={row.selectedPerson}
							isQuickAdded={row.selectedPerson
								? pageState.isQuickAddedPerson(row.selectedPerson.id)
								: false}
							disabled={rowLocked}
							state={pageState}
							{debounceMs}
							onselect={(person: ProjectedPersonSummary | null) =>
								pageState.selectPersonForRow('child', row.rowId, person)}
							onopenQuickAdd={(q: string) => pageState.openQuickAddModal('child', row.rowId, q)}
						/>
						{#if err}
							<p role="alert" class="mt-1.5 text-base font-medium text-brand-error-ink">
								{err}
							</p>
						{/if}
					</div>

					<div class="flex shrink-0 items-center justify-end gap-2">
						{@render statusBadge(row.stepStatus)}
						<Button
							variant="danger-outline"
							size="icon"
							disabled={rowLocked}
							onclick={() => pageState.removeRow('child', row.rowId)}
							aria-label={i18n.t('people.add.rel.removeRow')}
							title={i18n.t('people.add.rel.removeRow')}
						>
							<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
						</Button>
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- Partnerships Table -->
	<section aria-labelledby="partnerships-table-heading" class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h3 id="partnerships-table-heading" class="text-lg font-bold text-brand-ink">
				{i18n.t('people.add.rel.partnershipsTitle')}
			</h3>
			<Button variant="outline-primary" onclick={() => pageState.addRow('partnership')} {disabled}>
				<i class="bi bi-plus-lg text-base leading-none" aria-hidden="true"></i>
				<span>{i18n.t('people.add.rel.addPartnershipRow')}</span>
			</Button>
		</div>

		<div class="flex flex-col overflow-hidden rounded-xl border-2 border-brand-border">
			{#each pageState.partnershipRows as row, idx (row.rowId)}
				{@const rowLocked = disabled || row.createdRelationshipId !== null}
				{@const err = rowErrorText(row)}
				<div
					class="flex flex-col gap-4 border-b border-brand-border p-4 last:border-b-0 odd:bg-brand-card even:bg-brand-surface"
				>
					<div class="flex flex-col gap-3 sm:flex-row sm:items-start">
						<div class="min-w-0 flex-1">
							<PersonSearchCombobox
								id="partnership-search-{idx}"
								role="partnership"
								rowId={row.rowId}
								selectedPerson={row.selectedPerson}
								isQuickAdded={row.selectedPerson
									? pageState.isQuickAddedPerson(row.selectedPerson.id)
									: false}
								disabled={rowLocked}
								state={pageState}
								{debounceMs}
								onselect={(person: ProjectedPersonSummary | null) =>
									pageState.selectPersonForRow('partnership', row.rowId, person)}
								onopenQuickAdd={(q: string) =>
									pageState.openQuickAddModal('partnership', row.rowId, q)}
							/>
						</div>

						<div class="flex shrink-0 items-center justify-end gap-2">
							{@render statusBadge(row.stepStatus)}
							<Button
								variant="danger-outline"
								size="icon"
								disabled={rowLocked}
								onclick={() => pageState.removeRow('partnership', row.rowId)}
								aria-label={i18n.t('people.add.rel.removeRow')}
								title={i18n.t('people.add.rel.removeRow')}
							>
								<i class="bi bi-trash text-base leading-none" aria-hidden="true"></i>
							</Button>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
						<div class="flex flex-col gap-1.5">
							<label for="partnership-status-{idx}" class="text-base font-semibold text-brand-ink">
								{i18n.t('people.add.rel.statusColumn')}
							</label>
							<select
								id="partnership-status-{idx}"
								value={row.status}
								disabled={rowLocked}
								onchange={(e) =>
									pageState.updatePartnershipRow(row.rowId, {
										status: e.currentTarget.value as PartnershipStatus
									})}
								class={inputClasses('px-3 py-2')}
							>
								<option value="SPOUSE">{i18n.t('people.add.rel.status.SPOUSE')}</option>
								<option value="EX_SPOUSE">{i18n.t('people.add.rel.status.EX_SPOUSE')}</option>
							</select>
						</div>

						<FlexibleDateInput
							id="partnership-start-{idx}"
							label={i18n.t('people.add.rel.startDateColumn')}
							value={row.startDate}
							disabled={rowLocked}
							compact
							error={row.startDateErrorKey
								? i18n.t(row.startDateErrorKey)
								: (row.fieldErrors.startDate ?? null)}
							onchange={(val: string) =>
								pageState.updatePartnershipRow(row.rowId, { startDate: val })}
						/>

						<FlexibleDateInput
							id="partnership-end-{idx}"
							label={i18n.t('people.add.rel.endDateColumn')}
							value={row.endDate}
							disabled={rowLocked}
							compact
							error={row.endDateErrorKey
								? i18n.t(row.endDateErrorKey)
								: (row.fieldErrors.endDate ?? null)}
							onchange={(val: string) =>
								pageState.updatePartnershipRow(row.rowId, { endDate: val })}
						/>
					</div>

					{#if err}
						<p role="alert" class="text-base font-medium text-brand-error-ink">
							{err}
						</p>
					{/if}
				</div>
			{/each}
		</div>
	</section>
</div>
