<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import UserAccountMenu from './UserAccountMenu.svelte';

	interface Props {
		username: string;
		mobileSidebarOpen: boolean;
		ontogglesidebar: () => void;
		onclosesidebar: () => void;
	}

	let { username, mobileSidebarOpen, ontogglesidebar, onclosesidebar }: Props = $props();

	const i18n = getI18nContext();

	interface BreadcrumbItem {
		label: string;
		href: string;
		isCurrent: boolean;
		isLinkable: boolean;
	}

	const UUID_SEGMENT_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
	const NUMERIC_ID_PATTERN = /^\d+$/;
	const OPAQUE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

	const SEGMENT_LABEL_KEYS: Record<string, TranslationKey> = {
		settings: 'sidebar.settings',
		person: 'sidebar.person',
		people: 'sidebar.person',
		search: 'people.search.heading',
		add: 'people.add.heading',
		import: 'breadcrumb.import',
		admin: 'breadcrumb.admin',
		families: 'breadcrumb.families',
		'additional-information': 'breadcrumb.additionalInformation',
		'change-requests': 'sidebar.changeRequests',
		'backup-restore': 'sidebar.backupRestore',
		tree: 'tree.heading'
	};

	const NON_LINKABLE_SEGMENTS = new Set(['settings', 'admin', 'people', 'tree']);

	function formatSegmentLabel(segment: string): string {
		const lower = segment.toLowerCase();
		const key = SEGMENT_LABEL_KEYS[lower];
		if (key) {
			return i18n.t(key);
		}
		if (
			UUID_SEGMENT_PATTERN.test(segment) ||
			NUMERIC_ID_PATTERN.test(segment) ||
			OPAQUE_TOKEN_PATTERN.test(segment)
		) {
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
</script>

<header
	class="sticky top-0 z-30 border-b-2 border-brand-border bg-brand-card px-3 py-2.5 shadow-xs sm:px-6 sm:py-3"
>
	<div class="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3 lg:flex-nowrap">
		<!-- Left actions: Burger menu + Home button -->
		<div class="order-1 flex shrink-0 items-center gap-2 sm:gap-3">
			<!-- Burger menu button for smaller devices -->
			<Button
				variant="secondary"
				onclick={ontogglesidebar}
				aria-expanded={mobileSidebarOpen}
				aria-controls="mobile-sidebar"
				title={i18n.t('header.menu')}
				class="shrink-0 sm:px-3 lg:hidden"
			>
				<i class="bi bi-list text-2xl leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('header.menu')}</span>
			</Button>

			<!-- Back to main page button -->
			<a
				href={resolve('/(app)')}
				onclick={onclosesidebar}
				title={i18n.t('header.mainPage')}
				class={linkButtonClasses({ class: 'shrink-0' })}
			>
				<i class="bi bi-house-door-fill text-lg leading-none" aria-hidden="true"></i>
				<span class="sr-only sm:not-sr-only">{i18n.t('header.mainPage')}</span>
			</a>
		</div>

		<!-- Right side: Logged in as account menu -->
		<div class="order-2 ml-auto shrink-0 lg:order-3 lg:ml-0">
			<UserAccountMenu {username} />
		</div>

		<!-- Breadcrumbs: dedicated row on < lg, inline on lg+ -->
		<nav
			aria-label={i18n.t('header.breadcrumb')}
			class="order-3 w-full border-t border-brand-border/60 pt-1.5 lg:order-2 lg:w-auto lg:min-w-0 lg:flex-1 lg:border-t-0 lg:pt-0 lg:pl-2"
		>
			<ol
				class="flex flex-nowrap items-center gap-1.5 overflow-x-auto text-base leading-relaxed whitespace-nowrap sm:gap-2"
			>
				{#each breadcrumbs as crumb, index (crumb.href)}
					{@const hideRootOnMobile = index === 0 && breadcrumbs.length > 1}
					<li
						class={cn(
							'flex shrink-0 items-center gap-1.5 sm:gap-2',
							hideRootOnMobile && 'hidden sm:flex'
						)}
					>
						{#if index > 0}
							<i
								class={cn(
									'bi bi-chevron-right text-sm text-brand-muted',
									index === 1 && 'hidden sm:inline'
								)}
								aria-hidden="true"
							></i>
						{/if}
						{#if crumb.isCurrent}
							<span aria-current="page" class="py-1 font-semibold text-brand-ink">
								{crumb.label}
							</span>
						{:else if !crumb.isLinkable}
							<span class="py-1 font-medium text-brand-muted">
								{crumb.label}
							</span>
						{:else}
							<a
								href={resolve(crumb.href as '/(app)')}
								class="inline-flex min-h-11 items-center rounded-lg px-1.5 font-medium text-brand-primary underline underline-offset-4 hover:bg-brand-surface hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden sm:min-h-12 sm:px-2"
							>
								{crumb.label}
							</a>
						{/if}
					</li>
				{/each}
			</ol>
		</nav>
	</div>
</header>
