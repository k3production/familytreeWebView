<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PendingFamilySelection, PendingPasswordChange } from '../+page.server.js';
	import ChangePasswordForm from '../_components/ChangePasswordForm.svelte';
	import FamilySelectionForm from '../_components/FamilySelectionForm.svelte';
	import LoginForm from '../_components/LoginForm.svelte';

	interface Props {
		mode: 'login' | 'change-password' | 'select-family';
		pendingPassword?: PendingPasswordChange;
		pendingFamily?: PendingFamilySelection;
	}

	let { mode, pendingPassword, pendingFamily }: Props = $props();

	setI18nContext(() => 'en');
</script>

{#if mode === 'login'}
	<LoginForm adminContactEmail="admin@example.com" submittedUsername="" activeErrorKey={null} />
{:else if mode === 'change-password' && pendingPassword}
	<ChangePasswordForm pending={pendingPassword} activeErrorKey={null} />
{:else if mode === 'select-family' && pendingFamily}
	<FamilySelectionForm pending={pendingFamily} submittedFamily={null} activeErrorKey={null} />
{/if}
