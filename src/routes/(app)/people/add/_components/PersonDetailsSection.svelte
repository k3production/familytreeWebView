<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';
	import { formatPersonDisambiguation } from '../validation.js';
	import FlexibleDateInput from './FlexibleDateInput.svelte';

	interface Props {
		state: AddMemberState;
		disabled: boolean;
	}

	let { state: pageState, disabled }: Props = $props();

	const i18n = getI18nContext();

	const isMainPersonLocked = $derived(disabled || pageState.createdMainPersonId !== null);

	function fieldError(field: string): string | null {
		if (pageState.fieldErrorKeys[field]) {
			return i18n.t(pageState.fieldErrorKeys[field]);
		}
		if (pageState.apiFieldErrors[field]) {
			return pageState.apiFieldErrors[field];
		}
		return null;
	}

	const showDuplicateWarning = $derived(
		pageState.duplicateMatches.length > 0 && !pageState.duplicateWarningDismissed
	);
</script>

<div
	class="flex flex-col gap-5 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-xl font-bold text-brand-ink">
			{i18n.t('people.add.section.person')}
		</h2>
		{#if pageState.mainPersonStepStatus === 'succeeded'}
			<span
				class="inline-flex items-center gap-1.5 rounded-lg border-2 border-brand-primary bg-brand-surface px-3 py-1 text-base font-semibold text-brand-primary"
			>
				<i class="bi bi-check-circle-fill" aria-hidden="true"></i>
				{i18n.t('people.add.rel.stepSaved')}
			</span>
		{/if}
	</div>

	<p class="text-base leading-relaxed text-brand-muted">
		{i18n.t('common.requiredHint')}
	</p>

	<!-- Full Name -->
	<div class="flex flex-col gap-1.5">
		<label for="person-full-name" class="text-base font-semibold text-brand-ink">
			{i18n.t('people.add.field.fullName')}
			<span class="text-brand-error-ink" aria-hidden="true">*</span>
		</label>
		<input
			id="person-full-name"
			type="text"
			required
			bind:value={pageState.fullName}
			onblur={pageState.checkDuplicateFullName}
			disabled={isMainPersonLocked}
			placeholder={i18n.t('people.add.field.fullNamePlaceholder')}
			aria-invalid={fieldError('fullName') ? 'true' : undefined}
			aria-describedby={fieldError('fullName') ? 'person-full-name-error' : undefined}
			class={inputClasses(cn(fieldError('fullName') && 'border-brand-error-border'))}
		/>
		{#if fieldError('fullName')}
			<p
				id="person-full-name-error"
				role="alert"
				class="text-base font-medium text-brand-error-ink"
			>
				{fieldError('fullName')}
			</p>
		{/if}
	</div>

	<!-- Non-blocking duplicate-name warning -->
	{#if showDuplicateWarning}
		<Alert
			variant="error"
			icon="bi-exclamation-triangle-fill"
			dismissible
			dismissLabel={i18n.t('people.add.duplicate.dismiss')}
			ondismiss={pageState.dismissDuplicateWarning}
			class="border-amber-700 bg-amber-50 text-amber-950"
		>
			<p class="font-bold">{i18n.t('people.add.duplicate.title')}</p>
			<p class="mt-1 text-base">{i18n.t('people.add.duplicate.description')}</p>
			<ul class="mt-2 list-disc space-y-1 pl-5 text-base">
				{#each pageState.duplicateMatches as match (match.id)}
					{@const details = formatPersonDisambiguation(match, i18n.t('common.aboutYearPrefix'))}
					<li>
						<span class="font-semibold">{match.fullName}</span>
						{#if details}
							<span class="text-amber-900"> ({details})</span>
						{/if}
					</li>
				{/each}
			</ul>
		</Alert>
	{/if}

	<!-- Alias & Sex -->
	<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
		<div class="flex flex-col gap-1.5">
			<label for="person-alias" class="text-base font-semibold text-brand-ink">
				{i18n.t('people.add.field.alias')}
			</label>
			<input
				id="person-alias"
				type="text"
				bind:value={pageState.alias}
				disabled={isMainPersonLocked}
				placeholder={i18n.t('people.add.field.aliasPlaceholder')}
				class={inputClasses(cn(fieldError('alias') && 'border-brand-error-border'))}
			/>
			{#if fieldError('alias')}
				<p role="alert" class="text-base font-medium text-brand-error-ink">
					{fieldError('alias')}
				</p>
			{/if}
		</div>

		<div class="flex flex-col gap-1.5">
			<label for="person-sex" class="text-base font-semibold text-brand-ink">
				{i18n.t('people.add.field.sex')}
			</label>
			<select
				id="person-sex"
				bind:value={pageState.sex}
				disabled={isMainPersonLocked}
				class={inputClasses(cn(fieldError('sex') && 'border-brand-error-border'))}
			>
				<option value="">{i18n.t('people.add.field.sexUnspecified')}</option>
				<option value="M">{i18n.t('people.add.field.sexMale')}</option>
				<option value="F">{i18n.t('people.add.field.sexFemale')}</option>
			</select>
			{#if fieldError('sex')}
				<p role="alert" class="text-base font-medium text-brand-error-ink">
					{fieldError('sex')}
				</p>
			{/if}
		</div>
	</div>

	<!-- Dates of Birth & Death -->
	<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
		<FlexibleDateInput
			id="person-dob"
			label={i18n.t('people.add.field.dateOfBirth')}
			bind:value={pageState.dateOfBirth}
			disabled={isMainPersonLocked}
			error={fieldError('dateOfBirth')}
			showHint
		/>

		<FlexibleDateInput
			id="person-dod"
			label={i18n.t('people.add.field.dateOfDeath')}
			bind:value={pageState.dateOfDeath}
			disabled={isMainPersonLocked}
			error={fieldError('dateOfDeath')}
		/>
	</div>

	<!-- Place of Birth & PII Visibility -->
	<div class="grid grid-cols-1 gap-5 md:grid-cols-2">
		<div class="flex flex-col gap-1.5">
			<label for="person-pob" class="text-base font-semibold text-brand-ink">
				{i18n.t('people.add.field.placeOfBirth')}
			</label>
			<input
				id="person-pob"
				type="text"
				bind:value={pageState.placeOfBirth}
				disabled={isMainPersonLocked}
				placeholder={i18n.t('people.add.field.placeOfBirthPlaceholder')}
				class={inputClasses(cn(fieldError('placeOfBirth') && 'border-brand-error-border'))}
			/>
			{#if fieldError('placeOfBirth')}
				<p role="alert" class="text-base font-medium text-brand-error-ink">
					{fieldError('placeOfBirth')}
				</p>
			{/if}
		</div>

		<div class="flex flex-col gap-1.5">
			<label for="person-pii-visibility" class="text-base font-semibold text-brand-ink">
				{i18n.t('people.add.field.piiVisibility')}
			</label>
			<select
				id="person-pii-visibility"
				bind:value={pageState.piiVisibility}
				disabled={isMainPersonLocked}
				class={inputClasses(cn(fieldError('piiVisibility') && 'border-brand-error-border'))}
			>
				<option value="MASKED">{i18n.t('people.add.field.piiVisibility.MASKED')}</option>
				<option value="UNMASKED_TO_PARENTS">
					{i18n.t('people.add.field.piiVisibility.UNMASKED_TO_PARENTS')}
				</option>
				<option value="UNMASKED_TO_ALL">
					{i18n.t('people.add.field.piiVisibility.UNMASKED_TO_ALL')}
				</option>
			</select>
			{#if fieldError('piiVisibility')}
				<p role="alert" class="text-base font-medium text-brand-error-ink">
					{fieldError('piiVisibility')}
				</p>
			{/if}
		</div>
	</div>

	<!-- Address -->
	<div class="flex flex-col gap-1.5">
		<label for="person-address" class="text-base font-semibold text-brand-ink">
			{i18n.t('people.add.field.address')}
		</label>
		<textarea
			id="person-address"
			rows="2"
			bind:value={pageState.address}
			disabled={isMainPersonLocked}
			placeholder={i18n.t('people.add.field.addressPlaceholder')}
			class={inputClasses(
				cn('min-h-20 resize-y', fieldError('address') && 'border-brand-error-border')
			)}></textarea>
		{#if fieldError('address')}
			<p role="alert" class="text-base font-medium text-brand-error-ink">
				{fieldError('address')}
			</p>
		{/if}
	</div>
</div>
