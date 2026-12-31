<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { UserRole } from '#lib/types/api.js';
	import AppSidebar from '../AppSidebar.svelte';

	interface Props {
		isGlobalAdmin: boolean;
		userRole: UserRole | null;
		activeFamilyId: number | null;
		canAccessImport: boolean;
		canAddPerson?: boolean;
		pendingChangeRequestCount?: number;
	}

	let {
		isGlobalAdmin,
		userRole,
		activeFamilyId,
		canAccessImport,
		canAddPerson = true,
		pendingChangeRequestCount = 0
	}: Props = $props();

	setI18nContext(() => 'en');
</script>

<AppSidebar
	mobileOpen={false}
	onclose={() => {}}
	{isGlobalAdmin}
	{userRole}
	{activeFamilyId}
	{canAccessImport}
	{canAddPerson}
	{pendingChangeRequestCount}
	availableFamilies={[{ id: 1, name: 'Santoso Family' }]}
/>
