<script lang="ts">
	import LanguageSwitcher from '#lib/components/ui/LanguageSwitcher.svelte';
	import TextSizeSwitcher from '#lib/components/ui/TextSizeSwitcher.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import type { PageProps } from './$types';
	import ChangePasswordForm from './_components/ChangePasswordForm.svelte';
	import FamilySelectionForm from './_components/FamilySelectionForm.svelte';
	import LoginForm from './_components/LoginForm.svelte';

	let { data, form }: PageProps = $props();

	const activeErrorKey = $derived.by<TranslationKey | null>(() => {
		if (form && 'errorKey' in form && form.errorKey) {
			return form.errorKey;
		}
		return null;
	});

	const submittedUsername = $derived(
		form && 'username' in form && typeof form.username === 'string' ? form.username : ''
	);

	const submittedFamily = $derived(
		form &&
			'selectedFamily' in form &&
			typeof form.selectedFamily === 'string' &&
			form.selectedFamily
			? form.selectedFamily
			: null
	);
</script>

<main
	class="flex min-h-dvh w-full flex-col items-center justify-center bg-brand-surface px-4 py-8 text-brand-ink sm:px-6 md:px-8"
>
	<section
		aria-labelledby="login-heading"
		class="w-full max-w-md rounded-2xl border-2 border-brand-border bg-brand-card p-6 shadow-sm sm:p-8"
	>
		<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
			<TextSizeSwitcher />
			<LanguageSwitcher />
		</div>

		{#if data.pendingPasswordChange}
			<ChangePasswordForm pending={data.pendingPasswordChange} {activeErrorKey} />
		{:else if data.pendingFamilySelection}
			<FamilySelectionForm
				pending={data.pendingFamilySelection}
				{submittedFamily}
				{activeErrorKey}
			/>
		{:else}
			<LoginForm adminContactEmail={data.adminContactEmail} {submittedUsername} {activeErrorKey} />
		{/if}
	</section>
</main>
