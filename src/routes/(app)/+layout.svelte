<script lang="ts">
	import type { LayoutProps } from './$types';
	import AppFooter from './_components/AppFooter.svelte';
	import AppHeader from './_components/AppHeader.svelte';
	import AppSidebar from './_components/AppSidebar.svelte';

	let { data, children }: LayoutProps = $props();

	let mobileSidebarOpen = $state(false);

	function closeSidebar(): void {
		mobileSidebarOpen = false;
	}

	function toggleSidebar(): void {
		mobileSidebarOpen = !mobileSidebarOpen;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && mobileSidebarOpen) {
			closeSidebar();
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="flex min-h-dvh w-full flex-col overflow-x-clip bg-brand-surface text-brand-ink">
	<AppHeader
		username={data.username}
		{mobileSidebarOpen}
		ontogglesidebar={toggleSidebar}
		onclosesidebar={closeSidebar}
	/>

	<div class="flex min-w-0 flex-1">
		<AppSidebar
			mobileOpen={mobileSidebarOpen}
			onclose={closeSidebar}
			isGlobalAdmin={data.isGlobalAdmin}
			userRole={data.userRole}
			activeFamilyId={data.activeFamilyId}
			canAccessImport={data.canAccessImport}
			canAddPerson={data.canAddPerson}
			availableFamilies={data.availableFamilies}
		/>

		<main id="main-content" class="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
			{@render children()}
		</main>
	</div>

	<AppFooter
		copyright={data.footer.copyright}
		contactInfo={data.footer.contactInfo}
		contactEmail={data.footer.contactEmail}
	/>
</div>
