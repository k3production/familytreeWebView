<script lang="ts">
	import { enhance } from '$app/forms';
	import LanguageSwitcher from '#lib/components/ui/LanguageSwitcher.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { FamilyMembershipRole } from '#lib/types/api.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const i18n = getI18nContext();

	const ROLE_LABEL_KEYS: Record<FamilyMembershipRole, TranslationKey> = {
		FAMILY_ADMIN: 'login.family.role.FAMILY_ADMIN',
		USER: 'login.family.role.USER'
	};

	let showPassword = $state(false);
	let submitting = $state(false);
	let userSelectedFamily = $state<string | null>(null);

	const pending = $derived(data.pendingFamilySelection);

	const defaultSelectedFamily = $derived.by(() => {
		if (!pending) {
			return '';
		}
		if (
			form &&
			'selectedFamily' in form &&
			typeof form.selectedFamily === 'string' &&
			form.selectedFamily
		) {
			return form.selectedFamily;
		}
		if (pending.families.length > 0) {
			return String(pending.families[0].id);
		}
		return '';
	});

	const selectedFamily = $derived(userSelectedFamily ?? defaultSelectedFamily);

	const activeErrorKey = $derived.by<TranslationKey | null>(() => {
		if (form && 'errorKey' in form && form.errorKey) {
			return form.errorKey;
		}
		return null;
	});

	const submittedUsername = $derived(
		form && 'username' in form && typeof form.username === 'string' ? form.username : ''
	);

	const mailtoQuery = $derived.by(() => {
		const subject = encodeURIComponent(i18n.t('login.mailtoSubject'));
		const body = encodeURIComponent(i18n.t('login.mailtoBody'));
		return `subject=${subject}&body=${body}`;
	});
</script>

<main
	class="flex min-h-dvh w-full flex-col items-center justify-center bg-brand-surface px-4 py-8 text-brand-ink sm:px-6 md:px-8"
>
	<section
		aria-labelledby="login-heading"
		class="w-full max-w-md rounded-2xl border-2 border-brand-border bg-brand-card p-6 shadow-sm sm:p-8"
	>
		<div class="mb-4 flex justify-end">
			<LanguageSwitcher />
		</div>

		{#if pending}
			<header class="mb-6 text-center">
				<h1 id="login-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
					{i18n.t('login.family.heading')}
				</h1>
				<p class="mt-2 text-base leading-relaxed text-brand-muted">
					{i18n.t('login.family.subtitleUser')}
				</p>
				<p
					class="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-surface px-4 py-1.5 text-base font-medium text-brand-ink"
				>
					<i class="bi bi-person-circle text-lg text-brand-primary" aria-hidden="true"></i>
					<span>{i18n.t('login.family.signedInAs')}: <strong>{pending.username}</strong></span>
				</p>
			</header>

			{#if activeErrorKey}
				<div
					role="alert"
					aria-live="assertive"
					class="mb-6 flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
				>
					<i
						class="bi bi-exclamation-circle mt-0.5 shrink-0 text-xl leading-none"
						aria-hidden="true"
					></i>
					<p>{i18n.t(activeErrorKey)}</p>
				</div>
			{/if}

			<form
				method="POST"
				action="?/selectFamily"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						await update();
					};
				}}
				class="flex flex-col gap-5"
			>
				<fieldset class="flex flex-col gap-3">
					<legend class="mb-1 text-base font-semibold text-brand-ink">
						{i18n.t('login.family.listLegend')}
					</legend>

					{#each pending.families as family (family.id)}
						{@const optionValue = String(family.id)}
						{@const isSelected = selectedFamily === optionValue}
						<label
							class="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors focus-within:ring-4 focus-within:ring-brand-primary/25 motion-reduce:transition-none {isSelected
								? 'border-brand-primary bg-brand-surface'
								: 'border-brand-border bg-brand-card hover:border-brand-ink'}"
						>
							<input
								type="radio"
								name="familyId"
								value={optionValue}
								checked={isSelected}
								disabled={submitting}
								onchange={() => (userSelectedFamily = optionValue)}
								class="mt-1 h-5 w-5 shrink-0 accent-brand-primary"
							/>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center justify-between gap-2">
									<span class="text-lg leading-snug font-semibold text-brand-ink">
										{family.name}
									</span>
									<span
										class="rounded-lg border border-brand-border bg-brand-card px-2.5 py-0.5 text-base font-medium text-brand-muted"
									>
										{i18n.t(ROLE_LABEL_KEYS[family.role])}
									</span>
								</span>
							</span>
						</label>
					{/each}
				</fieldset>

				<button
					type="submit"
					disabled={submitting || !selectedFamily}
					title={submitting ? i18n.t('login.family.submitting') : i18n.t('login.family.submit')}
					class="mt-2 inline-flex min-h-12 w-full min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3.5 text-lg font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:px-6"
				>
					<i class="bi bi-box-arrow-in-right text-xl leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">
						{submitting ? i18n.t('login.family.submitting') : i18n.t('login.family.submit')}
					</span>
				</button>
			</form>

			<form
				method="POST"
				action="?/cancelFamilySelection"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						userSelectedFamily = null;
						await update();
					};
				}}
				class="mt-4"
			>
				<button
					type="submit"
					disabled={submitting}
					title={i18n.t('login.family.backToLogin')}
					class="inline-flex min-h-12 w-full min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-card px-4 py-3 text-lg font-semibold text-brand-ink transition-colors hover:border-brand-ink hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:px-5"
				>
					<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('login.family.backToLogin')}</span>
				</button>
			</form>
		{:else}
			<header class="mb-6 text-center">
				<h1 id="login-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
					{i18n.t('login.heading')}
				</h1>
				<p class="mt-2 text-base leading-relaxed text-brand-muted">
					{i18n.t('login.subtitle')}
				</p>
			</header>

			{#if activeErrorKey}
				<div
					role="alert"
					aria-live="assertive"
					class="mb-6 flex items-start gap-3 rounded-xl border-2 border-brand-error-border bg-brand-error-bg p-4 text-base leading-relaxed font-medium text-brand-error-ink"
				>
					<i
						class="bi bi-exclamation-circle mt-0.5 shrink-0 text-xl leading-none"
						aria-hidden="true"
					></i>
					<p>{i18n.t(activeErrorKey)}</p>
				</div>
			{/if}

			<form
				method="POST"
				action="?/login"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						userSelectedFamily = null;
						await update();
					};
				}}
				class="flex flex-col gap-5"
			>
				<div class="flex flex-col gap-2">
					<label for="username" class="text-base font-semibold text-brand-ink">
						{i18n.t('login.username')}
					</label>
					<input
						id="username"
						name="username"
						type="text"
						value={submittedUsername}
						autocomplete="username"
						required
						disabled={submitting}
						placeholder={i18n.t('login.usernamePlaceholder')}
						class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-3 text-lg text-brand-ink placeholder:text-brand-muted/70 focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
					/>
				</div>

				<div class="flex flex-col gap-2">
					<label for="password" class="text-base font-semibold text-brand-ink">
						{i18n.t('login.password')}
					</label>
					<div class="flex items-stretch gap-2">
						<input
							id="password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							autocomplete="current-password"
							required
							disabled={submitting}
							placeholder={i18n.t('login.passwordPlaceholder')}
							class="min-h-12 w-full flex-1 rounded-xl border-2 border-brand-border bg-brand-card px-4 py-3 text-lg text-brand-ink placeholder:text-brand-muted/70 focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
						/>
						<button
							type="button"
							onclick={() => (showPassword = !showPassword)}
							aria-pressed={showPassword}
							title={showPassword ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
							class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-3 text-base font-semibold text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none sm:min-w-20 sm:px-4"
						>
							<i
								class="bi {showPassword ? 'bi-eye-slash' : 'bi-eye'} text-lg leading-none"
								aria-hidden="true"
							></i>
							<span class="sr-only sm:not-sr-only">
								{showPassword ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
							</span>
						</button>
					</div>
				</div>

				<button
					type="submit"
					disabled={submitting}
					title={submitting ? i18n.t('login.submitting') : i18n.t('login.submit')}
					class="mt-2 inline-flex min-h-12 w-full min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3.5 text-lg font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:px-6"
				>
					<i class="bi bi-box-arrow-in-right text-xl leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">
						{submitting ? i18n.t('login.submitting') : i18n.t('login.submit')}
					</span>
				</button>
			</form>

			<div class="mt-6 border-t border-brand-border pt-6 text-center">
				<p class="mb-3 text-base leading-relaxed text-brand-muted">
					{i18n.t('login.forgotPassword')}
				</p>
				<a
					href="mailto:{data.adminContactEmail}?{mailtoQuery}"
					title={i18n.t('login.contactAdmin')}
					class="inline-flex min-h-12 w-full min-w-12 items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-card px-4 py-3 text-lg font-semibold text-brand-primary transition-colors hover:bg-brand-surface focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none sm:px-5"
				>
					<i class="bi bi-envelope text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('login.contactAdmin')}</span>
				</a>
			</div>
		{/if}
	</section>
</main>
