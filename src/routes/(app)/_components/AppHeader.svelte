<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import LanguageSwitcher from '#lib/components/ui/LanguageSwitcher.svelte';
	import TextSizeSwitcher from '#lib/components/ui/TextSizeSwitcher.svelte';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';

	interface Props {
		mobileSidebarOpen: boolean;
		ontogglesidebar: () => void;
		onclosesidebar: () => void;
	}

	let { mobileSidebarOpen, ontogglesidebar, onclosesidebar }: Props = $props();

	const i18n = getI18nContext();

	interface BreadcrumbItem {
		label: string;
		href: string;
		isCurrent: boolean;
		isLinkable: boolean;
	}

	const UUID_SEGMENT_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
	const NUMERIC_ID_PATTERN = /^\d+$/;

	const SEGMENT_LABEL_KEYS: Record<string, TranslationKey> = {
		settings: 'sidebar.settings',
		person: 'sidebar.person',
		people: 'sidebar.person',
		search: 'people.search.heading',
		add: 'people.add.heading',
		import: 'breadcrumb.import',
		admin: 'breadcrumb.admin',
		families: 'breadcrumb.families',
		'additional-information': 'breadcrumb.additionalInformation'
	};

	const NON_LINKABLE_SEGMENTS = new Set(['settings', 'admin', 'people']);

	function formatSegmentLabel(segment: string): string {
		const lower = segment.toLowerCase();
		const key = SEGMENT_LABEL_KEYS[lower];
		if (key) {
			return i18n.t(key);
		}
		if (UUID_SEGMENT_PATTERN.test(segment) || NUMERIC_ID_PATTERN.test(segment)) {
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
	class="sticky top-0 z-30 border-b-2 border-brand-border bg-brand-card px-3 py-3 shadow-xs sm:px-6"
>
	<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
		<div class="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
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
									class="inline-flex min-h-12 items-center rounded-lg px-2 font-medium text-brand-primary underline underline-offset-4 hover:text-brand-primary-hover focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
								>
									{crumb.label}
								</a>
							{/if}
						</li>
					{/each}
				</ol>
			</nav>
		</div>

		<!-- Right side: Text size + Logout button + Language switcher -->
		<div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
			<TextSizeSwitcher />

			<form method="POST" action="/logout" class="shrink-0">
				<Button type="submit" variant="danger-outline" title={i18n.t('header.logout')}>
					<i class="bi bi-box-arrow-right text-lg leading-none" aria-hidden="true"></i>
					<span class="sr-only sm:not-sr-only">{i18n.t('header.logout')}</span>
				</Button>
			</form>

			<LanguageSwitcher />
		</div>
	</div>
</header>
