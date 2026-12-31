<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses, linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';

	interface Props {
		adminContactEmail: string;
		submittedUsername: string;
		activeErrorKey: TranslationKey | null;
	}

	let { adminContactEmail, submittedUsername, activeErrorKey }: Props = $props();

	const i18n = getI18nContext();

	let showPassword = $state(false);
	let submitting = $state(false);
	let userTypedUsername = $state<string | null>(null);
	let password = $state('');

	const username = $derived(userTypedUsername ?? submittedUsername);

	const mailtoQuery = $derived.by(() => {
		const subject = encodeURIComponent(i18n.t('login.mailtoSubject'));
		const body = encodeURIComponent(i18n.t('login.mailtoBody'));
		return `subject=${subject}&body=${body}`;
	});
</script>

<header class="mb-6 text-center">
	<h1 id="login-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
		{i18n.t('login.heading')}
	</h1>
	<p class="mt-2 text-base leading-relaxed text-brand-muted">
		{i18n.t('login.subtitle')}
	</p>
</header>

{#if activeErrorKey}
	<Alert class="mb-6">
		<p>{i18n.t(activeErrorKey)}</p>
	</Alert>
{/if}

<form
	method="POST"
	action="?/login"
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
		<label for="username" class="text-base font-semibold text-brand-ink">
			{i18n.t('login.username')}
		</label>
		<input
			id="username"
			name="username"
			type="text"
			value={username}
			oninput={(event) => {
				userTypedUsername = event.currentTarget.value;
			}}
			autocomplete="username"
			required
			disabled={submitting}
			placeholder={i18n.t('login.usernamePlaceholder')}
			class={inputClasses('py-3 text-lg')}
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
				bind:value={password}
				autocomplete="current-password"
				required
				disabled={submitting}
				placeholder={i18n.t('login.passwordPlaceholder')}
				class={inputClasses('flex-1 py-3 text-lg')}
			/>
			<Button
				variant="secondary"
				onclick={() => (showPassword = !showPassword)}
				aria-pressed={showPassword}
				title={showPassword ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				class="shrink-0 py-0 sm:min-w-20"
			>
				<i
					class="bi {showPassword ? 'bi-eye-slash' : 'bi-eye'} text-lg leading-none"
					aria-hidden="true"
				></i>
				<span class="sr-only sm:not-sr-only">
					{showPassword ? i18n.t('login.hidePassword') : i18n.t('login.showPassword')}
				</span>
			</Button>
		</div>
	</div>

	<Button
		type="submit"
		size="lg"
		fullWidth
		disabled={submitting}
		title={submitting ? i18n.t('login.submitting') : i18n.t('login.submit')}
		class="mt-2 py-3.5"
	>
		<i class="bi bi-box-arrow-in-right text-xl leading-none" aria-hidden="true"></i>
		<span class="sr-only sm:not-sr-only">
			{submitting ? i18n.t('login.submitting') : i18n.t('login.submit')}
		</span>
	</Button>
</form>

<div class="mt-6 border-t border-brand-border pt-6 text-center">
	<p class="mb-3 text-base leading-relaxed text-brand-muted">
		{i18n.t('login.forgotPassword')}
	</p>
	<a
		href="mailto:{adminContactEmail}?{mailtoQuery}"
		title={i18n.t('login.contactAdmin')}
		class={linkButtonClasses({
			variant: 'outline-primary',
			size: 'lg',
			fullWidth: true,
			class: 'sm:px-5'
		})}
	>
		<i class="bi bi-envelope text-lg leading-none" aria-hidden="true"></i>
		<span class="sr-only sm:not-sr-only">{i18n.t('login.contactAdmin')}</span>
	</a>
</div>
