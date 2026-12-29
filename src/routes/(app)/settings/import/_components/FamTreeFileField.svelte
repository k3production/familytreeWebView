<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import { inputClasses } from '#lib/components/ui/styles.js';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { formatFileSize } from '#lib/utils/format.js';

	interface Props {
		id: string;
		hintId: string;
		name: string;
		accept: string;
		labelKey: TranslationKey;
		hintKey: TranslationKey;
		invalidErrorKey: TranslationKey;
		file: File | null;
		valid: boolean;
		invalid: boolean;
		disabled: boolean;
		inputEl?: HTMLInputElement | null;
		onchange: (file: File | null) => void;
		onclear: () => void;
	}

	let {
		id,
		hintId,
		name,
		accept,
		labelKey,
		hintKey,
		invalidErrorKey,
		file,
		valid,
		invalid,
		disabled,
		inputEl = $bindable(null),
		onchange,
		onclear
	}: Props = $props();

	const i18n = getI18nContext();

	function handleChange(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const selected = input.files && input.files.length > 0 ? input.files[0] : null;
		onchange(selected);
	}
</script>

<div class="flex flex-col gap-2 rounded-xl border-2 border-brand-border bg-brand-surface p-4">
	<label for={id} class="text-base font-semibold text-brand-ink">
		{i18n.t(labelKey)}
		<span class="text-brand-error-ink" aria-hidden="true">*</span>
	</label>
	<p id={hintId} class="text-base leading-relaxed text-brand-muted">
		{i18n.t(hintKey)}
	</p>
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
		<input
			bind:this={inputEl}
			{id}
			{name}
			type="file"
			{accept}
			required
			{disabled}
			aria-describedby={hintId}
			aria-invalid={invalid ? 'true' : undefined}
			onchange={handleChange}
			class={inputClasses(
				'cursor-pointer px-3 py-2 file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-primary file:px-4 file:py-2 file:text-base file:font-semibold file:text-white hover:file:bg-brand-primary-hover'
			)}
		/>
		{#if file}
			<Button
				variant="secondary"
				onclick={onclear}
				{disabled}
				title={i18n.t('import.field.clear')}
				class="shrink-0 bg-brand-card px-4"
			>
				<i class="bi bi-x-lg text-base leading-none" aria-hidden="true"></i>
				<span>{i18n.t('import.field.clear')}</span>
			</Button>
		{/if}
	</div>
	{#if file && valid}
		<p class="flex items-center gap-2 text-base font-medium text-brand-primary">
			<i class="bi bi-file-earmark-text shrink-0 text-lg" aria-hidden="true"></i>
			<span class="break-all">
				{i18n.t('import.field.selectedFile')}: {file.name} ({formatFileSize(file.size)})
			</span>
		</p>
	{:else if invalid}
		<p role="alert" class="text-base font-semibold text-brand-error-ink">
			{i18n.t(invalidErrorKey)}
		</p>
	{/if}
</div>
