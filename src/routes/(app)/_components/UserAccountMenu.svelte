<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import LanguageSwitcher from '#lib/components/ui/LanguageSwitcher.svelte';
	import TextSizeSwitcher from '#lib/components/ui/TextSizeSwitcher.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';

	interface Props {
		username: string;
	}

	let { username }: Props = $props();

	const i18n = getI18nContext();

	let open = $state(false);
	let loggingOut = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();
	let triggerEl: HTMLButtonElement | undefined = $state();

	const panelId = 'user-account-menu-panel';
	const triggerTooltip = $derived(`${i18n.t('header.loggedInAs')} ${username}`);

	function toggleMenu(): void {
		open = !open;
	}

	function closeMenu(): void {
		open = false;
	}

	function handleWindowPointerDown(event: PointerEvent): void {
		if (!open || !containerEl) {
			return;
		}
		if (event.target instanceof Node && !containerEl.contains(event.target)) {
			closeMenu();
		}
	}

	function handleWindowFocusIn(event: FocusEvent): void {
		if (!open || !containerEl) {
			return;
		}
		if (event.target instanceof Node && !containerEl.contains(event.target)) {
			closeMenu();
		}
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && open) {
			closeMenu();
			triggerEl?.focus();
		}
	}
</script>

<svelte:window
	onpointerdown={handleWindowPointerDown}
	onfocusin={handleWindowFocusIn}
	onkeydown={handleWindowKeydown}
/>

<div bind:this={containerEl} class="relative shrink-0">
	<button
		bind:this={triggerEl}
		type="button"
		onclick={toggleMenu}
		aria-expanded={open}
		aria-haspopup="true"
		aria-controls={panelId}
		aria-label={triggerTooltip}
		title={triggerTooltip}
		class={cn(
			'inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-base font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden motion-reduce:transition-none sm:px-4',
			open
				? 'border-brand-primary bg-brand-surface text-brand-ink'
				: 'border-brand-border bg-brand-card text-brand-ink hover:border-brand-primary hover:bg-brand-surface'
		)}
	>
		<i
			class="bi bi-person-circle shrink-0 text-xl leading-none text-brand-primary"
			aria-hidden="true"
		></i>
		<span class="hidden text-brand-muted sm:inline">{i18n.t('header.loggedInAs')}</span>
		<span class="max-w-28 truncate font-bold text-brand-ink sm:max-w-44">{username}</span>
		<i
			class="bi {open
				? 'bi-chevron-up'
				: 'bi-chevron-down'} shrink-0 text-sm leading-none text-brand-muted"
			aria-hidden="true"
		></i>
	</button>

	{#if open}
		<div
			id={panelId}
			role="region"
			aria-label={i18n.t('header.accountMenu')}
			class="absolute right-0 z-40 mt-2 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-4 shadow-lg sm:w-80"
		>
			<div class="flex items-center gap-3 border-b-2 border-brand-border pb-3">
				<i
					class="bi bi-person-circle shrink-0 text-2xl leading-none text-brand-primary"
					aria-hidden="true"
				></i>
				<div class="min-w-0">
					<p class="text-base leading-snug text-brand-muted">{i18n.t('header.loggedInAs')}</p>
					<p class="truncate text-lg leading-snug font-bold text-brand-ink">{username}</p>
				</div>
			</div>

			<div class="flex flex-col gap-2">
				<p class="text-base font-semibold text-brand-ink">{i18n.t('textSize.label')}</p>
				<div>
					<TextSizeSwitcher />
				</div>
			</div>

			<div class="flex flex-col gap-2">
				<p class="text-base font-semibold text-brand-ink">{i18n.t('language.label')}</p>
				<div>
					<LanguageSwitcher showLabels />
				</div>
			</div>

			<div class="border-t-2 border-brand-border pt-3">
				<form
					method="POST"
					action="/logout"
					onsubmit={() => {
						loggingOut = true;
					}}
				>
					<Button
						type="submit"
						variant="danger-outline"
						fullWidth
						disabled={loggingOut}
						title={loggingOut ? i18n.t('header.loggingOut') : i18n.t('header.logout')}
					>
						<i
							class={cn(
								'bi text-lg leading-none',
								loggingOut
									? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
									: 'bi-box-arrow-right'
							)}
							aria-hidden="true"
						></i>
						<span>{loggingOut ? i18n.t('header.loggingOut') : i18n.t('header.logout')}</span>
					</Button>
				</form>
			</div>
		</div>
	{/if}
</div>
