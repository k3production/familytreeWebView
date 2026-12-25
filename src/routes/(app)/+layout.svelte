<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import LanguageSwitcher from '#lib/components/ui/LanguageSwitcher.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const i18n = getI18nContext();
	let mobileSidebarOpen = $state(false);
	let settingsExpanded = $state(true);

	interface BreadcrumbItem {
		label: string;
		href: string;
		isCurrent: boolean;
		isLinkable: boolean;
	}

	const UUID_SEGMENT_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

	const SEGMENT_LABEL_KEYS: Record<string, TranslationKey> = {
		settings: 'sidebar.settings',
		person: 'sidebar.person',
		import: 'breadcrumb.import',
		admin: 'breadcrumb.admin',
		families: 'breadcrumb.families',
		'additional-information': 'breadcrumb.additionalInformation'
	};

	const NON_LINKABLE_SEGMENTS = new Set(['settings', 'admin']);

	function formatSegmentLabel(segment: string): string {
		const lower = segment.toLowerCase();
		const key = SEGMENT_LABEL_KEYS[lower];
		if (key) {
			return i18n.t(key);
		}
		if (UUID_SEGMENT_PATTERN.test(segment)) {
			return i18n.t('breadcrumb.details');
		}
		return segment
			.split('-')
			.filter(Boolean)
			.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
			.join(' ');
	}

	const breadcrumbs = $derived.by<BreadcrumbItem[]>(() => {
		const segments = page.url.pathname.split('/').filter(Boolean);
		const items: BreadcrumbItem[] = [
			{
				label: i18n.t('header.mainPage'),
				href: '/',
				isCurrent: segments.length === 0,
				isLinkable: true
			}
		];

		let currentPath = '';
		for (let index = 0; index < segments.length; index++) {
			const segment = segments[index];
			currentPath += `/${segment}`;
			items.push({
				label: formatSegmentLabel(segment),
				href: currentPath,
				isCurrent: index === segments.length - 1,
				isLinkable: !NON_LINKABLE_SEGMENTS.has(segment.toLowerCase())
			});
		}

		return items;
	});

	const isAdmin = $derived(
		data.isGlobalAdmin || data.userRole === 'ADMIN' || data.userRole === 'FAMILY_ADMIN'
	);
	const canAccessSettings = $derived(isAdmin || data.canAccessImport);
	const showFamilySwitcher = $derived(data.isGlobalAdmin || data.availableFamilies.length > 1);
	const currentFamilyValue = $derived(
		data.activeFamilyId !== null ? String(data.activeFamilyId) : 'global'
	);
	const familiesHref = '/settings/families';
	const additionalInfoHref = '/settings/additional-information';
	const importHref = '/settings/import';
	const isFamiliesActive = $derived(page.url.pathname.startsWith(familiesHref));
	const isAdditionalInfoActive = $derived(page.url.pathname.startsWith(additionalInfoHref));
	const isSettingsSectionActive = $derived(page.url.pathname.startsWith('/settings'));
	const isImportActive = $derived(page.url.pathname.startsWith(importHref));

	function toggleSettings(): void {
		settingsExpanded = !settingsExpanded;
	}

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

{#snippet moduleList(idPrefix: string)}
	<nav aria-label={i18n.t('sidebar.modules')} class="flex flex-1 flex-col gap-2 p-4">
		{#if showFamilySwitcher}
			<form
				method="POST"
				action="/switch-family"
				class="mb-3 flex flex-col gap-2 rounded-xl border-2 border-brand-border bg-brand-surface p-3"
			>
				<input type="hidden" name="redirectTo" value={page.url.pathname} />
				<label
					for="{idPrefix}-family-select"
					class="text-base font-semibold tracking-wide text-brand-ink"
				>
					{i18n.t('sidebar.familyContext')}
				</label>
				<select
					id="{idPrefix}-family-select"
					name="familyId"
					value={currentFamilyValue}
					class="min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-3 py-2 text-base font-medium text-brand-ink focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
				>
					{#if data.isGlobalAdmin}
						<option value="global">{i18n.t('login.family.globalOption')}</option>
					{/if}
					{#each data.availableFamilies as family (family.id)}
						<option value={String(family.id)}>{family.name}</option>
					{/each}
				</select>
				<button
					type="submit"
					title={i18n.t('sidebar.switchFamily')}
					class="inline-flex min-h-12 w-full min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-primary px-3 py-2 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active motion-reduce:transition-none sm:px-4"
				>
					<i class="bi bi-arrow-left-right text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('sidebar.switchFamily')}</span>
				</button>
			</form>
		{/if}

		<p class="px-3 pb-2 text-base font-semibold tracking-wide text-brand-muted uppercase">
			{i18n.t('sidebar.modules')}
		</p>
		<ul class="flex flex-col gap-2">
			{#if canAccessSettings}
				<li>
					<button
						type="button"
						onclick={toggleSettings}
						aria-expanded={settingsExpanded}
						aria-controls="{idPrefix}-settings-submenu"
						class="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-lg font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none {isSettingsSectionActive
							? 'border-brand-border bg-brand-surface text-brand-ink'
							: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'}"
					>
						<span class="flex items-center gap-3">
							<i class="bi bi-gear shrink-0 text-xl text-brand-primary" aria-hidden="true"></i>
							<span>{i18n.t('sidebar.settings')}</span>
						</span>
						<i
							class="bi {settingsExpanded
								? 'bi-chevron-down'
								: 'bi-chevron-right'} text-base text-brand-muted"
							aria-hidden="true"
						></i>
					</button>

					{#if settingsExpanded}
						<ul
							id="{idPrefix}-settings-submenu"
							class="mt-1.5 ml-4 flex flex-col gap-1.5 border-l-2 border-brand-border pl-3"
						>
							{#if isAdmin}
								<li>
									<a
										href={resolve('/(app)/settings/families')}
										onclick={closeSidebar}
										aria-current={isFamiliesActive ? 'page' : undefined}
										class="flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none {isFamiliesActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'}"
									>
										<i
											class="bi bi-houses shrink-0 text-lg {isFamiliesActive
												? 'text-white'
												: 'text-brand-primary'}"
											aria-hidden="true"
										></i>
										<span>{i18n.t('sidebar.families')}</span>
									</a>
								</li>

								<li>
									<a
										href={resolve('/(app)/settings/additional-information')}
										onclick={closeSidebar}
										aria-current={isAdditionalInfoActive ? 'page' : undefined}
										class="flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none {isAdditionalInfoActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'}"
									>
										<i
											class="bi bi-list-ul shrink-0 text-lg {isAdditionalInfoActive
												? 'text-white'
												: 'text-brand-primary'}"
											aria-hidden="true"
										></i>
										<span>{i18n.t('sidebar.additionalInformation')}</span>
									</a>
								</li>
							{/if}

							{#if data.canAccessImport}
								<li>
									<a
										href={resolve('/(app)/settings/import')}
										onclick={closeSidebar}
										aria-current={isImportActive ? 'page' : undefined}
										class="flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none {isImportActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'}"
									>
										<i
											class="bi bi-upload shrink-0 text-lg {isImportActive
												? 'text-white'
												: 'text-brand-primary'}"
											aria-hidden="true"
										></i>
										<span>{i18n.t('sidebar.import')}</span>
									</a>
								</li>
							{/if}
						</ul>
					{/if}
				</li>
			{/if}

			<li>
				<div
					class="flex min-h-12 items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-lg font-medium text-brand-ink"
				>
					<i class="bi bi-people shrink-0 text-xl text-brand-primary" aria-hidden="true"></i>
					<span>{i18n.t('sidebar.person')}</span>
				</div>
			</li>
		</ul>
	</nav>
{/snippet}

<div class="flex min-h-dvh w-full flex-col overflow-x-clip bg-brand-surface text-brand-ink">
	<!-- Header -->
	<header
		class="sticky top-0 z-30 border-b-2 border-brand-border bg-brand-card px-3 py-3 shadow-xs sm:px-6"
	>
		<div class="flex items-center justify-between gap-2 sm:gap-3">
			<div class="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
				<!-- Burger menu button for smaller devices -->
				<button
					type="button"
					onclick={toggleSidebar}
					aria-expanded={mobileSidebarOpen}
					aria-controls="mobile-sidebar"
					title={i18n.t('header.menu')}
					class="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-3 py-2 text-base font-semibold text-brand-ink transition-colors hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none motion-reduce:transition-none lg:hidden"
				>
					<i class="bi bi-list text-2xl leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('header.menu')}</span>
				</button>

				<!-- Back to main page button -->
				<a
					href={resolve('/(app)')}
					onclick={closeSidebar}
					title={i18n.t('header.mainPage')}
					class="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-brand-primary bg-brand-primary px-3 py-2 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/35 focus-visible:outline-none active:bg-brand-primary-active motion-reduce:transition-none sm:px-4"
				>
					<i class="bi bi-house-door-fill text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('header.mainPage')}</span>
				</a>

				<!-- Breadcrumbs -->
				<nav aria-label={i18n.t('header.breadcrumb')} class="min-w-0 pl-1">
					<ol class="flex flex-wrap items-center gap-1.5 text-base leading-relaxed sm:gap-2">
						{#each breadcrumbs as crumb, index (crumb.href)}
							<li class="flex items-center gap-1.5 sm:gap-2">
								{#if index > 0}
									<i class="bi bi-chevron-right text-sm text-brand-muted" aria-hidden="true"></i>
								{/if}
								{#if crumb.isCurrent}
									<span aria-current="page" class="font-semibold text-brand-ink">
										{crumb.label}
									</span>
								{:else if !crumb.isLinkable}
									<span class="font-medium text-brand-muted">
										{crumb.label}
									</span>
								{:else}
									<a
										href={resolve(crumb.href as '/(app)')}
										class="inline-flex min-h-12 items-center rounded-lg px-2 font-medium text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
									>
										{crumb.label}
									</a>
								{/if}
							</li>
						{/each}
					</ol>
				</nav>
			</div>

			<!-- Right side: Logout button + Language switcher -->
			<div class="flex shrink-0 items-center gap-2">
				<form method="POST" action="/logout" class="shrink-0">
					<button
						type="submit"
						title={i18n.t('header.logout')}
						class="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-error-border bg-brand-card px-3 py-2 text-base font-semibold text-brand-error-ink transition-colors hover:bg-brand-error-bg focus-visible:ring-4 focus-visible:ring-brand-error-border/25 focus-visible:outline-none motion-reduce:transition-none sm:px-4"
					>
						<i class="bi bi-box-arrow-right text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only">{i18n.t('header.logout')}</span>
					</button>
				</form>

				<LanguageSwitcher />
			</div>
		</div>
	</header>

	<!-- Body: Sidebar + Main Area -->
	<div class="flex min-w-0 flex-1">
		<!-- Desktop persistent left sidebar -->
		<aside
			aria-label="Sidebar navigation"
			class="hidden w-64 shrink-0 border-r-2 border-brand-border bg-brand-card lg:flex lg:flex-col"
		>
			{@render moduleList('desktop')}
		</aside>

		<!-- Mobile / Tablet slide-over sidebar -->
		{#if mobileSidebarOpen}
			<div
				class="fixed inset-0 z-40 lg:hidden"
				role="dialog"
				aria-modal="true"
				aria-label={i18n.t('sidebar.modules')}
			>
				<button
					type="button"
					onclick={closeSidebar}
					aria-label={i18n.t('sidebar.closeMenu')}
					class="fixed inset-0 bg-brand-ink/50"
				></button>

				<aside
					id="mobile-sidebar"
					class="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r-2 border-brand-border bg-brand-card shadow-xl"
				>
					<div class="flex items-center justify-between border-b-2 border-brand-border px-4 py-3">
						<span class="text-lg font-bold text-brand-ink">{i18n.t('sidebar.navigation')}</span>
						<button
							type="button"
							onclick={closeSidebar}
							title={i18n.t('sidebar.close')}
							class="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-border bg-brand-surface px-3 py-2 text-base font-semibold text-brand-ink hover:border-brand-ink focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
						>
							<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
							<span class="sr-only sm:not-sr-only">{i18n.t('sidebar.close')}</span>
						</button>
					</div>

					{@render moduleList('mobile')}
				</aside>
			</div>
		{/if}

		<!-- Main content area -->
		<main id="main-content" class="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
			{@render children()}
		</main>
	</div>

	<!-- Footer -->
	<footer
		class="border-t-2 border-brand-border bg-brand-card px-4 py-4 text-center text-base leading-relaxed text-brand-muted sm:px-6 lg:px-8"
	>
		<div class="flex flex-col items-center justify-center gap-1">
			<p class="font-medium text-brand-ink">{data.footer.copyright}</p>

			<div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
				{#if data.footer.contactInfo}
					<span>{data.footer.contactInfo}</span>
				{/if}
				{#if data.footer.contactEmail}
					<a
						href="mailto:{data.footer.contactEmail}"
						class="inline-flex min-h-12 items-center gap-2 rounded-lg font-semibold text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-none"
					>
						<i class="bi bi-envelope text-lg leading-none" aria-hidden="true"></i>
						<span>{data.footer.contactEmail}</span>
					</a>
				{/if}
			</div>
		</div>
	</footer>
</div>
