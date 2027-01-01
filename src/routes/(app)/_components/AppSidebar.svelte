<script lang="ts">
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { UserRole } from '#lib/types/api.js';
	import { cn } from '#lib/utils/cn.js';
	import type { SwitchableFamily } from '../+layout.server.js';

	interface Props {
		mobileOpen: boolean;
		onclose: () => void;
		isGlobalAdmin: boolean;
		userRole: UserRole | null;
		activeFamilyId: number | null;
		canAccessImport: boolean;
		canAddPerson: boolean;
		pendingChangeRequestCount?: number;
		availableFamilies: SwitchableFamily[];
	}

	let {
		mobileOpen,
		onclose,
		isGlobalAdmin,
		userRole,
		activeFamilyId,
		canAccessImport,
		canAddPerson,
		pendingChangeRequestCount = 0,
		availableFamilies
	}: Props = $props();

	const i18n = getI18nContext();
	let settingsExpanded = $state(true);
	let peopleExpanded = $state(true);
	let switchingFamily = $state(false);
	let userSelectedFamily = $state<string | null>(null);

	const isGlobalAdminContext = $derived(isGlobalAdmin && activeFamilyId === null);
	const isFamilyAdminContext = $derived(
		(isGlobalAdmin && activeFamilyId !== null) || userRole === 'FAMILY_ADMIN'
	);
	const canAccessSettings = $derived(isGlobalAdminContext || isFamilyAdminContext);
	const showFamiliesLink = $derived(isGlobalAdminContext);
	const showImportLink = $derived(isFamilyAdminContext && canAccessImport);
	const showFamilySwitcher = $derived(isGlobalAdmin || availableFamilies.length > 1);
	const currentFamilyValue = $derived(activeFamilyId !== null ? String(activeFamilyId) : 'global');
	const selectedFamilyValue = $derived(userSelectedFamily ?? currentFamilyValue);
	const pendingPathname = $derived(navigating.to?.url.pathname ?? null);

	const familiesHref = '/settings/families';
	const usersHref = '/settings/users';
	const additionalInfoHref = '/settings/additional-information';
	const importHref = '/settings/import';
	const changeRequestsHref = '/change-requests';
	const backupRestoreHref = '/backup-restore';
	const searchPeopleHref = '/people/search';
	const addPersonHref = '/people/add';
	const isFamiliesActive = $derived(page.url.pathname.startsWith(familiesHref));
	const isUsersActive = $derived(page.url.pathname.startsWith(usersHref));
	const isAdditionalInfoActive = $derived(page.url.pathname.startsWith(additionalInfoHref));
	const isSettingsSectionActive = $derived(page.url.pathname.startsWith('/settings'));
	const isImportActive = $derived(page.url.pathname.startsWith(importHref));
	const isChangeRequestsActive = $derived(page.url.pathname.startsWith(changeRequestsHref));
	const isBackupRestoreActive = $derived(page.url.pathname.startsWith(backupRestoreHref));
	const isPeopleSectionActive = $derived(page.url.pathname.startsWith('/people'));
	const isSearchPeopleActive = $derived(page.url.pathname.startsWith(searchPeopleHref));
	const isAddPersonActive = $derived(page.url.pathname.startsWith(addPersonHref));
	const pendingBadgeText = $derived(
		pendingChangeRequestCount > 99 ? '99+' : String(pendingChangeRequestCount)
	);

	const isFamiliesPending = $derived(
		!isFamiliesActive && (pendingPathname?.startsWith(familiesHref) ?? false)
	);
	const isUsersPending = $derived(
		!isUsersActive && (pendingPathname?.startsWith(usersHref) ?? false)
	);
	const isAdditionalInfoPending = $derived(
		!isAdditionalInfoActive && (pendingPathname?.startsWith(additionalInfoHref) ?? false)
	);
	const isImportPending = $derived(
		!isImportActive && (pendingPathname?.startsWith(importHref) ?? false)
	);
	const isChangeRequestsPending = $derived(
		!isChangeRequestsActive && (pendingPathname?.startsWith(changeRequestsHref) ?? false)
	);
	const isBackupRestorePending = $derived(
		!isBackupRestoreActive && (pendingPathname?.startsWith(backupRestoreHref) ?? false)
	);
	const isSearchPeoplePending = $derived(
		!isSearchPeopleActive && (pendingPathname?.startsWith(searchPeopleHref) ?? false)
	);
	const isAddPersonPending = $derived(
		!isAddPersonActive && (pendingPathname?.startsWith(addPersonHref) ?? false)
	);

	function toggleSettings(): void {
		settingsExpanded = !settingsExpanded;
	}

	function togglePeople(): void {
		peopleExpanded = !peopleExpanded;
	}
</script>

{#snippet moduleList(idPrefix: string)}
	<nav aria-label={i18n.t('sidebar.modules')} class="flex flex-1 flex-col gap-2 p-4">
		{#if showFamilySwitcher}
			<form
				method="POST"
				action="/switch-family"
				onsubmit={() => {
					switchingFamily = true;
				}}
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
					value={selectedFamilyValue}
					onchange={(event) => {
						userSelectedFamily = event.currentTarget.value;
					}}
					class={inputClasses('px-3 py-2 font-medium')}
				>
					{#if isGlobalAdmin}
						<option value="global">{i18n.t('login.family.globalOption')}</option>
					{/if}
					{#each availableFamilies as family (family.id)}
						<option value={String(family.id)}>{family.name}</option>
					{/each}
				</select>
				<Button
					type="submit"
					fullWidth
					disabled={switchingFamily}
					title={switchingFamily
						? i18n.t('sidebar.switchingFamily')
						: i18n.t('sidebar.switchFamily')}
				>
					<i
						class={cn(
							'bi text-lg leading-none',
							switchingFamily
								? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
								: 'bi-arrow-left-right'
						)}
						aria-hidden="true"
					></i>
					<span class="sr-only sm:not-sr-only">
						{switchingFamily ? i18n.t('sidebar.switchingFamily') : i18n.t('sidebar.switchFamily')}
					</span>
				</Button>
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
						class={cn(
							'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-lg font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
							isSettingsSectionActive
								? 'border-brand-border bg-brand-surface text-brand-ink'
								: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
						)}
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
							{#if showFamiliesLink}
								<li>
									<a
										href={resolve('/(app)/settings/families')}
										onclick={onclose}
										aria-current={isFamiliesActive ? 'page' : undefined}
										class={cn(
											'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
											isFamiliesActive
												? 'border-brand-primary bg-brand-primary text-white'
												: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
										)}
									>
										<i
											class="bi bi-houses shrink-0 text-lg {isFamiliesActive
												? 'text-white'
												: 'text-brand-primary'}"
											aria-hidden="true"
										></i>
										<span class="flex-1">{i18n.t('sidebar.families')}</span>
										{#if isFamiliesPending}
											<i
												class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
												aria-hidden="true"
											></i>
										{/if}
									</a>
								</li>
							{/if}

							<li>
								<a
									href={resolve('/(app)/settings/users')}
									onclick={onclose}
									aria-current={isUsersActive ? 'page' : undefined}
									class={cn(
										'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
										isUsersActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
									)}
								>
									<i
										class="bi bi-person-gear shrink-0 text-lg {isUsersActive
											? 'text-white'
											: 'text-brand-primary'}"
										aria-hidden="true"
									></i>
									<span class="flex-1">{i18n.t('sidebar.users')}</span>
									{#if isUsersPending}
										<i
											class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
											aria-hidden="true"
										></i>
									{/if}
								</a>
							</li>

							<li>
								<a
									href={resolve('/(app)/settings/additional-information')}
									onclick={onclose}
									aria-current={isAdditionalInfoActive ? 'page' : undefined}
									class={cn(
										'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
										isAdditionalInfoActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
									)}
								>
									<i
										class="bi bi-list-ul shrink-0 text-lg {isAdditionalInfoActive
											? 'text-white'
											: 'text-brand-primary'}"
										aria-hidden="true"
									></i>
									<span class="flex-1">{i18n.t('sidebar.additionalInformation')}</span>
									{#if isAdditionalInfoPending}
										<i
											class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
											aria-hidden="true"
										></i>
									{/if}
								</a>
							</li>

							{#if showImportLink}
								<li>
									<a
										href={resolve('/(app)/settings/import')}
										onclick={onclose}
										aria-current={isImportActive ? 'page' : undefined}
										class={cn(
											'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
											isImportActive
												? 'border-brand-primary bg-brand-primary text-white'
												: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
										)}
									>
										<i
											class="bi bi-upload shrink-0 text-lg {isImportActive
												? 'text-white'
												: 'text-brand-primary'}"
											aria-hidden="true"
										></i>
										<span class="flex-1">{i18n.t('sidebar.import')}</span>
										{#if isImportPending}
											<i
												class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
												aria-hidden="true"
											></i>
										{/if}
									</a>
								</li>
							{/if}
						</ul>
					{/if}
				</li>
			{/if}

			{#if isFamilyAdminContext}
				<li>
					<a
						href={resolve('/(app)/change-requests')}
						onclick={onclose}
						aria-current={isChangeRequestsActive ? 'page' : undefined}
						class={cn(
							'flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-lg font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
							isChangeRequestsActive
								? 'border-brand-primary bg-brand-primary text-white'
								: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
						)}
					>
						<span class="flex min-w-0 items-center gap-3">
							<i
								class="bi bi-clipboard-check shrink-0 text-xl {isChangeRequestsActive
									? 'text-white'
									: 'text-brand-primary'}"
								aria-hidden="true"
							></i>
							<span class="truncate">{i18n.t('sidebar.changeRequests')}</span>
						</span>
						<span class="flex shrink-0 items-center gap-2">
							{#if pendingChangeRequestCount > 0}
								<span
									data-testid="pending-change-requests-badge"
									class={cn(
										'inline-flex min-w-7 items-center justify-center rounded-full px-2 py-0.5 text-base leading-tight font-bold',
										isChangeRequestsActive
											? 'bg-white text-brand-primary'
											: 'bg-brand-error-ink text-white'
									)}
								>
									<span aria-hidden="true">{pendingBadgeText}</span>
									<span class="sr-only">
										{pendingBadgeText}
										{i18n.t('sidebar.pendingApprovalsLabel')}
									</span>
								</span>
							{/if}
							{#if isChangeRequestsPending}
								<i
									class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
									aria-hidden="true"
								></i>
							{/if}
						</span>
					</a>
				</li>
			{/if}

			{#if canAccessSettings}
				<li>
					<a
						href={resolve('/(app)/backup-restore')}
						onclick={onclose}
						aria-current={isBackupRestoreActive ? 'page' : undefined}
						class={cn(
							'flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-lg font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
							isBackupRestoreActive
								? 'border-brand-primary bg-brand-primary text-white'
								: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
						)}
					>
						<span class="flex min-w-0 items-center gap-3">
							<i
								class="bi bi-archive shrink-0 text-xl {isBackupRestoreActive
									? 'text-white'
									: 'text-brand-primary'}"
								aria-hidden="true"
							></i>
							<span class="truncate">{i18n.t('sidebar.backupRestore')}</span>
						</span>
						{#if isBackupRestorePending}
							<i
								class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
								aria-hidden="true"
							></i>
						{/if}
					</a>
				</li>
			{/if}

			<li>
				<button
					type="button"
					onclick={togglePeople}
					aria-expanded={peopleExpanded}
					aria-controls="{idPrefix}-people-submenu"
					class={cn(
						'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-lg font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
						isPeopleSectionActive
							? 'border-brand-border bg-brand-surface text-brand-ink'
							: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
					)}
				>
					<span class="flex items-center gap-3">
						<i class="bi bi-people shrink-0 text-xl text-brand-primary" aria-hidden="true"></i>
						<span>{i18n.t('sidebar.person')}</span>
					</span>
					<i
						class="bi {peopleExpanded
							? 'bi-chevron-down'
							: 'bi-chevron-right'} text-base text-brand-muted"
						aria-hidden="true"
					></i>
				</button>

				{#if peopleExpanded}
					<ul
						id="{idPrefix}-people-submenu"
						class="mt-1.5 ml-4 flex flex-col gap-1.5 border-l-2 border-brand-border pl-3"
					>
						<li>
							<a
								href={resolve('/(app)/people/search')}
								onclick={onclose}
								aria-current={isSearchPeopleActive ? 'page' : undefined}
								class={cn(
									'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
									isSearchPeopleActive
										? 'border-brand-primary bg-brand-primary text-white'
										: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
								)}
							>
								<i
									class="bi bi-search shrink-0 text-lg {isSearchPeopleActive
										? 'text-white'
										: 'text-brand-primary'}"
									aria-hidden="true"
								></i>
								<span class="flex-1">{i18n.t('sidebar.searchPeople')}</span>
								{#if isSearchPeoplePending}
									<i
										class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
										aria-hidden="true"
									></i>
								{/if}
							</a>
						</li>

						{#if canAddPerson}
							<li>
								<a
									href={resolve('/(app)/people/add')}
									onclick={onclose}
									aria-current={isAddPersonActive ? 'page' : undefined}
									class={cn(
										'flex min-h-12 items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none',
										isAddPersonActive
											? 'border-brand-primary bg-brand-primary text-white'
											: 'border-transparent text-brand-ink hover:border-brand-border hover:bg-brand-surface'
									)}
								>
									<i
										class="bi bi-person-plus shrink-0 text-lg {isAddPersonActive
											? 'text-white'
											: 'text-brand-primary'}"
										aria-hidden="true"
									></i>
									<span class="flex-1">{i18n.t('sidebar.addFamilyMember')}</span>
									{#if isAddPersonPending}
										<i
											class="bi bi-arrow-repeat inline-block shrink-0 animate-spin text-base leading-none text-brand-primary motion-reduce:animate-none"
											aria-hidden="true"
										></i>
									{/if}
								</a>
							</li>
						{/if}
					</ul>
				{/if}
			</li>
		</ul>
	</nav>
{/snippet}

<!-- Desktop persistent left sidebar -->
<aside
	aria-label={i18n.t('sidebar.navigation')}
	class="hidden w-64 shrink-0 border-r-2 border-brand-border bg-brand-card lg:flex lg:flex-col"
>
	{@render moduleList('desktop')}
</aside>

<!-- Mobile / Tablet slide-over sidebar -->
{#if mobileOpen}
	<div
		class="fixed inset-0 z-40 lg:hidden"
		role="dialog"
		aria-modal="true"
		aria-label={i18n.t('sidebar.modules')}
	>
		<button
			type="button"
			onclick={onclose}
			aria-label={i18n.t('sidebar.closeMenu')}
			class="fixed inset-0 bg-brand-ink/50"
		></button>

		<aside
			id="mobile-sidebar"
			class="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r-2 border-brand-border bg-brand-card shadow-xl"
		>
			<div class="flex items-center justify-between border-b-2 border-brand-border px-4 py-3">
				<span class="text-lg font-bold text-brand-ink">{i18n.t('sidebar.navigation')}</span>
				<Button
					variant="secondary"
					onclick={onclose}
					title={i18n.t('sidebar.close')}
					class="sm:px-3"
				>
					<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('sidebar.close')}</span>
				</Button>
			</div>

			{@render moduleList('mobile')}
		</aside>
	</div>
{/if}
