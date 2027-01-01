<script lang="ts">
	import { resolve } from '$app/paths';
	import { linkButtonClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import type { BackupTabScope } from '../backup-helpers.js';

	interface Props {
		scope: BackupTabScope;
		activeFamilyName: string | null;
		disabled: boolean;
		downloading: boolean;
		ondownloadstart: () => void;
	}

	let { scope, activeFamilyName, disabled, downloading, ondownloadstart }: Props = $props();

	const i18n = getI18nContext();

	const isSystem = $derived(scope === 'ALL_FAMILIES');
	const downloadHref = $derived(
		isSystem
			? resolve('/(app)/backup-restore/api/download/system')
			: resolve('/(app)/backup-restore/api/download/family')
	);
	const headingId = $derived(isSystem ? 'backup-download-system' : 'backup-download-family');
</script>

<section
	aria-labelledby={headingId}
	class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
>
	<div class="flex items-start gap-3">
		<div
			class="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-brand-border bg-brand-surface text-brand-primary"
			aria-hidden="true"
		>
			<i class="bi {isSystem ? 'bi-hdd-stack' : 'bi-download'} text-2xl leading-none"></i>
		</div>
		<div class="min-w-0 flex-1">
			<h2 id={headingId} class="text-xl leading-snug font-bold text-brand-ink sm:text-2xl">
				{isSystem ? i18n.t('backup.download.systemTitle') : i18n.t('backup.download.familyTitle')}
			</h2>
			{#if !isSystem && activeFamilyName}
				<p class="mt-1 text-base font-semibold text-brand-primary">
					{i18n.t('backup.scope.activeFamilyLabel')}: {activeFamilyName}
				</p>
			{/if}
			<p class="mt-1 text-base leading-relaxed text-brand-muted">
				{isSystem
					? i18n.t('backup.download.systemDescription')
					: i18n.t('backup.download.familyDescription')}
			</p>
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-3 pt-1">
		{#if disabled}
			<span
				aria-disabled="true"
				class={cn(
					linkButtonClasses({ variant: 'primary', size: 'lg' }),
					'pointer-events-none opacity-60'
				)}
			>
				<i class="bi bi-file-earmark-zip text-xl leading-none" aria-hidden="true"></i>
				<span>
					{isSystem
						? i18n.t('backup.download.systemButton')
						: i18n.t('backup.download.familyButton')}
				</span>
			</span>
		{:else}
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={downloadHref}
				download
				onclick={ondownloadstart}
				class={linkButtonClasses({ variant: 'primary', size: 'lg', class: 'w-full sm:w-auto' })}
			>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
				<i
					class={cn(
						'bi text-xl leading-none',
						downloading
							? 'bi-arrow-repeat inline-block animate-spin motion-reduce:animate-none'
							: 'bi-file-earmark-zip'
					)}
					aria-hidden="true"
				></i>
				<span>
					{downloading
						? i18n.t('backup.download.preparing')
						: isSystem
							? i18n.t('backup.download.systemButton')
							: i18n.t('backup.download.familyButton')}
				</span>
			</a>
		{/if}

		{#if downloading}
			<p role="status" aria-live="polite" class="text-base font-medium text-brand-muted">
				{i18n.t('backup.download.startedHint')}
			</p>
		{/if}
	</div>
</section>
