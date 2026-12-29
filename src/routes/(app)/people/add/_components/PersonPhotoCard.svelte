<script lang="ts">
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AddMemberState } from '../add-member-state.svelte.js';

	interface Props {
		state: AddMemberState;
		disabled: boolean;
	}

	let { state: pageState, disabled }: Props = $props();

	const i18n = getI18nContext();
	let fileInputEl = $state<HTMLInputElement | null>(null);

	const photoControlsDisabled = $derived(
		disabled || !pageState.canUploadPhoto || pageState.uploadedPhotoId !== null
	);

	const photoErrorText = $derived.by(() => {
		if (pageState.photoErrorKey) {
			return i18n.t(pageState.photoErrorKey);
		}
		return pageState.photoErrorMessage;
	});

	function openFilePicker(): void {
		if (photoControlsDisabled) return;
		fileInputEl?.click();
	}

	async function handleFileChange(event: Event): Promise<void> {
		const target = event.currentTarget as HTMLInputElement;
		const file = target.files?.[0] ?? null;
		await pageState.selectPhoto(file);
		if (target) {
			target.value = '';
		}
	}

	function handleRemove(): void {
		pageState.removePhoto();
		if (fileInputEl) {
			fileInputEl.value = '';
		}
	}
</script>

<div
	class="flex flex-col gap-4 rounded-2xl border-2 border-brand-border bg-brand-card p-5 shadow-xs sm:p-6"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-xl font-bold text-brand-ink">
			{i18n.t('people.add.section.photo')}
		</h2>
		{#if pageState.photoStepStatus === 'succeeded'}
			<span
				class="inline-flex items-center gap-1.5 rounded-lg border-2 border-brand-primary bg-brand-surface px-3 py-1 text-base font-semibold text-brand-primary"
			>
				<i class="bi bi-check-circle-fill" aria-hidden="true"></i>
				{i18n.t('people.add.rel.stepSaved')}
			</span>
		{:else if pageState.photoStepStatus === 'failed'}
			<span
				class="inline-flex items-center gap-1.5 rounded-lg border-2 border-brand-error-border bg-brand-error-bg px-3 py-1 text-base font-semibold text-brand-error-ink"
			>
				<i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i>
				{i18n.t('people.add.rel.stepFailed')}
			</span>
		{/if}
	</div>

	<!-- Preview or Bootstrap bi-person-fill placeholder -->
	<div
		class="mx-auto flex aspect-square w-full max-w-60 items-center justify-center overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-surface"
	>
		{#if pageState.photoPreviewDataUrl}
			<img
				src={pageState.photoPreviewDataUrl}
				alt={i18n.t('people.add.photo.previewAlt')}
				class="size-full object-cover"
			/>
		{:else}
			<i class="bi bi-person-fill text-8xl text-brand-muted/60" aria-hidden="true"></i>
		{/if}
	</div>

	{#if pageState.photoFile}
		<p
			class="truncate text-center text-base font-medium text-brand-ink"
			title={pageState.photoFile.name}
		>
			{pageState.photoFile.name}
		</p>
	{/if}

	<input
		bind:this={fileInputEl}
		id="person-photo-input"
		type="file"
		accept="image/jpeg,image/png,image/webp"
		disabled={photoControlsDisabled}
		onchange={handleFileChange}
		aria-label={i18n.t('people.add.photo.choose')}
		class="sr-only"
	/>

	<div class="flex flex-wrap justify-center gap-2">
		<Button
			variant="outline-primary"
			onclick={openFilePicker}
			disabled={photoControlsDisabled}
			title={pageState.photoFile
				? i18n.t('people.add.photo.replace')
				: i18n.t('people.add.photo.choose')}
		>
			<i class="bi bi-camera text-lg leading-none" aria-hidden="true"></i>
			<span>
				{pageState.photoFile
					? i18n.t('people.add.photo.replace')
					: i18n.t('people.add.photo.choose')}
			</span>
		</Button>

		{#if pageState.photoFile}
			<Button
				variant="danger-outline"
				onclick={handleRemove}
				disabled={photoControlsDisabled}
				title={i18n.t('people.add.photo.remove')}
			>
				<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
				<span>{i18n.t('people.add.photo.remove')}</span>
			</Button>
		{/if}
	</div>

	{#if !pageState.canUploadPhoto}
		<Alert icon="bi-info-circle-fill" class="border-brand-border bg-brand-surface text-brand-ink">
			<p>{i18n.t('people.add.photo.noPermission')}</p>
		</Alert>
	{/if}

	{#if photoErrorText}
		<Alert icon="bi-exclamation-circle-fill">
			<p>{photoErrorText}</p>
		</Alert>
	{/if}

	<div
		class="space-y-1.5 rounded-xl border-2 border-brand-border bg-brand-surface p-3 text-base leading-relaxed text-brand-muted"
	>
		<p class="font-medium text-brand-ink">
			<i class="bi bi-info-circle mr-1.5 text-brand-primary" aria-hidden="true"></i>
			{i18n.t('people.add.photo.warning')}
		</p>
		<p>{i18n.t('people.add.photo.constraints')}</p>
	</div>
</div>
