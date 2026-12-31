<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PendingPasswordChange } from '../+page.server.js';

	interface Props {
		pending: PendingPasswordChange;
		activeErrorKey: TranslationKey | null;
	}

	let { pending, activeErrorKey }: Props = $props();

	const i18n = getI18nContext();

	const MIN_PASSWORD_LENGTH = 8;
	const MAX_PASSWORD_LENGTH = 128;

	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let showCurrent = $state(false);
	let showNew = $state(false);
	let showConfirm = $state(false);
	let submitting = $state(false);

	const isLengthValid = $derived(
		newPassword.length >= MIN_PASSWORD_LENGTH && newPassword.length <= MAX_PASSWORD_LENGTH
	);
	const isDifferentFromCurrent = $derived(
		newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword
	);
	const isMatch = $derived(newPassword.length > 0 && newPassword === confirmPassword);
	const canSubmit = $derived(
		!submitting && currentPassword.length > 0 && isLengthValid && isDifferentFromCurrent && isMatch
	);
</script>

<header class="mb-6 text-center">
	<h1 id="login-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
		{i18n.t('login.changePassword.heading')}
	</h1>
	<p class="mt-2 text-base leading-relaxed text-brand-muted">
		{i18n.t('login.changePassword.subtitle')}
	</p>
	<p
		class="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-surface px-4 py-1.5 text-base font-medium text-brand-ink"
	>
		<i class="bi bi-person-circle text-lg text-brand-primary" aria-hidden="true"></i>
		<span>{i18n.t('login.family.signedInAs')}: <strong>{pending.username}</strong></span>
	</p>
</header>

{#if activeErrorKey}
	<Alert class="mb-6">
		<p>{i18n.t(activeErrorKey)}</p>
	</Alert>
{/if}

<form
	method="POST"
	action="?/changePassword"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			await update({ reset: false });
		};
	}}
	class="flex flex-col gap-5"
>
	<div class="flex flex-col gap-2">
		<label for="current-password" class="text-base font-semibold text-brand-ink">
			{i18n.t('login.changePassword.currentLabel')}
			<span class="text-brand-error-ink" aria-hidden="true">*</span>
		</label>
		<div class="flex items-stretch gap-2">
			<input
				id="current-password"
				name="currentPassword"
				type={showCurrent ? 'text' : 'password'}
				bind:value={currentPassword}
				autocomplete="current-password"
				required
				disabled={submitting}
				placeholder={i18n.t('login.changePassword.currentPlaceholder')}
				class={inputClasses('flex-1 py-3 text-lg')}
			/>
			<Button
				variant="secondary"
				onclick={() => (showCurrent = !showCurrent)}
				aria-pressed={showCurrent}
				title={showCurrent ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				class="shrink-0 py-0 sm:min-w-20"
			>
				<i
					class="bi {showCurrent ? 'bi-eye-slash' : 'bi-eye'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span class="sr-only sm:not-sr-only">
					{showCurrent ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				</span>
			</Button>
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<label for="new-password" class="text-base font-semibold text-brand-ink">
			{i18n.t('login.changePassword.newLabel')}
			<span class="text-brand-error-ink" aria-hidden="true">*</span>
		</label>
		<div class="flex items-stretch gap-2">
			<input
				id="new-password"
				name="newPassword"
				type={showNew ? 'text' : 'password'}
				bind:value={newPassword}
				autocomplete="new-password"
				required
				minlength={MIN_PASSWORD_LENGTH}
				maxlength={MAX_PASSWORD_LENGTH}
				disabled={submitting}
				placeholder={i18n.t('login.changePassword.newPlaceholder')}
				class={inputClasses('flex-1 py-3 text-lg')}
			/>
			<Button
				variant="secondary"
				onclick={() => (showNew = !showNew)}
				aria-pressed={showNew}
				title={showNew ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				class="shrink-0 py-0 sm:min-w-20"
			>
				<i class="bi {showNew ? 'bi-eye-slash' : 'bi-eye'} text-lg leading-none" aria-hidden="true"
				></i>
				<span class="sr-only sm:not-sr-only">
					{showNew ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				</span>
			</Button>
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<label for="confirm-password" class="text-base font-semibold text-brand-ink">
			{i18n.t('login.changePassword.confirmLabel')}
			<span class="text-brand-error-ink" aria-hidden="true">*</span>
		</label>
		<div class="flex items-stretch gap-2">
			<input
				id="confirm-password"
				name="confirmPassword"
				type={showConfirm ? 'text' : 'password'}
				bind:value={confirmPassword}
				autocomplete="new-password"
				required
				minlength={MIN_PASSWORD_LENGTH}
				maxlength={MAX_PASSWORD_LENGTH}
				disabled={submitting}
				placeholder={i18n.t('login.changePassword.confirmPlaceholder')}
				class={inputClasses('flex-1 py-3 text-lg')}
			/>
			<Button
				variant="secondary"
				onclick={() => (showConfirm = !showConfirm)}
				aria-pressed={showConfirm}
				title={showConfirm ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				class="shrink-0 py-0 sm:min-w-20"
			>
				<i
					class="bi {showConfirm ? 'bi-eye-slash' : 'bi-eye'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span class="sr-only sm:not-sr-only">
					{showConfirm ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				</span>
			</Button>
		</div>
	</div>

	<ul
		aria-label={i18n.t('login.changePassword.requirementsLabel')}
		class="flex flex-col gap-1.5 rounded-xl border border-brand-border bg-brand-surface p-3.5 text-base"
	>
		<li
			class="flex items-center gap-2 {isLengthValid
				? 'text-brand-success-ink'
				: 'text-brand-muted'}"
		>
			<i
				class="bi {isLengthValid ? 'bi-check-circle-fill' : 'bi-circle'} text-base leading-none"
				aria-hidden="true"
			></i>
			<span>{i18n.t('login.changePassword.hint.length')}</span>
		</li>
		<li
			class="flex items-center gap-2 {isDifferentFromCurrent
				? 'text-brand-success-ink'
				: 'text-brand-muted'}"
		>
			<i
				class="bi {isDifferentFromCurrent
					? 'bi-check-circle-fill'
					: 'bi-circle'} text-base leading-none"
				aria-hidden="true"
			></i>
			<span>{i18n.t('login.changePassword.hint.different')}</span>
		</li>
		<li class="flex items-center gap-2 {isMatch ? 'text-brand-success-ink' : 'text-brand-muted'}">
			<i
				class="bi {isMatch ? 'bi-check-circle-fill' : 'bi-circle'} text-base leading-none"
				aria-hidden="true"
			></i>
			<span>{i18n.t('login.changePassword.hint.match')}</span>
		</li>
	</ul>

	<Button
		type="submit"
		size="lg"
		fullWidth
		disabled={!canSubmit}
		title={submitting
			? i18n.t('login.changePassword.submitting')
			: i18n.t('login.changePassword.submit')}
		class="mt-1 py-3.5"
	>
		<i class="bi bi-shield-lock text-xl leading-none" aria-hidden="true"></i>
		<span>
			{submitting
				? i18n.t('login.changePassword.submitting')
				: i18n.t('login.changePassword.submit')}
		</span>
	</Button>
</form>

<form
	method="POST"
	action="?/cancelFamilySelection"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			await update();
		};
	}}
	class="mt-4"
>
	<Button
		type="submit"
		variant="secondary"
		size="lg"
		fullWidth
		disabled={submitting}
		title={i18n.t('login.family.backToLogin')}
		class="bg-brand-card hover:bg-brand-surface sm:px-5"
	>
		<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
		<span>{i18n.t('login.family.backToLogin')}</span>
	</Button>
</form>
