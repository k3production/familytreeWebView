<script lang="ts">
	import { inputClasses } from '#lib/components/ui/styles.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { cn } from '#lib/utils/cn.js';
	import {
		formatFlexibleDateDisplay,
		formatIsoToDmy,
		getTodayIsoDate,
		isApproximateYearDate,
		isFullIsoDate,
		isYearOnlyDate,
		parseDmyToIso
	} from '../validation.js';

	interface Props {
		id: string;
		label: string;
		value: string;
		disabled?: boolean;
		readonly?: boolean;
		error?: string | null;
		showHint?: boolean;
		compact?: boolean;
		onchange?: (value: string) => void;
	}

	let {
		id,
		label,
		value = $bindable(''),
		disabled = false,
		readonly = false,
		error = null,
		showHint = false,
		compact = false,
		onchange
	}: Props = $props();

	const i18n = getI18nContext();
	const todayIso = getTodayIsoDate();

	let manualYearOnlyMode = $state(false);
	let manualApproximate = $state(false);
	let focusedExactText = $state<string | null>(null);
	let nativePickerEl = $state<HTMLInputElement | null>(null);

	const yearOnlyMode = $derived.by(() => {
		if (isFullIsoDate(value)) return false;
		if (isYearOnlyDate(value)) return true;
		return manualYearOnlyMode;
	});

	const isApproximate = $derived.by(() => {
		const trimmed = value.trim();
		if (isApproximateYearDate(trimmed)) return true;
		if (/^\d{4}$/.test(trimmed)) return false;
		return manualApproximate;
	});

	const yearDigitsValue = $derived.by(() => {
		const trimmed = value.trim();
		return trimmed.endsWith('~') ? trimmed.slice(0, -1) : trimmed;
	});

	const exactDisplayValue = $derived(
		focusedExactText !== null
			? focusedExactText
			: isFullIsoDate(value)
				? formatIsoToDmy(value)
				: value
	);

	const readonlyDisplayValue = $derived(
		formatFlexibleDateDisplay(value, i18n.t('common.aboutYearPrefix'))
	);

	const nativePickerValue = $derived(isFullIsoDate(value) ? value : '');

	function switchMode(toYearOnly: boolean): void {
		if (disabled || yearOnlyMode === toYearOnly) return;
		focusedExactText = null;
		manualYearOnlyMode = toYearOnly;
		manualApproximate = false;
		const trimmed = value.trim();
		if (toYearOnly) {
			const iso = parseDmyToIso(trimmed) ?? trimmed;
			const next = iso.length >= 4 && /^\d{4}/.test(iso) ? iso.slice(0, 4) : '';
			value = next;
			onchange?.(next);
		} else if (isYearOnlyDate(trimmed) || trimmed.length === 4) {
			value = '';
			onchange?.('');
		}
	}

	function handleYearInput(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		const raw = target.value;
		const hasTilde = raw.includes('~');
		if (hasTilde) {
			manualApproximate = true;
		}
		const cleaned = raw.replace(/~/g, '').slice(0, 4);
		const nextApproximate = hasTilde || isApproximate;
		const next = cleaned && nextApproximate ? `${cleaned}~` : cleaned;
		value = next;
		onchange?.(next);
	}

	function handleApproximateChange(event: Event): void {
		const checked = (event.currentTarget as HTMLInputElement).checked;
		manualApproximate = checked;
		const digits = yearDigitsValue.trim();
		if (digits) {
			const next = checked ? `${digits}~` : digits;
			value = next;
			onchange?.(next);
		}
	}

	function handleExactTextInput(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		const raw = target.value;
		focusedExactText = raw;
		const parsedIso = parseDmyToIso(raw);
		const next = parsedIso ?? raw;
		value = next;
		onchange?.(next);
	}

	function handleExactTextBlur(): void {
		focusedExactText = null;
	}

	function handleNativePickerChange(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		const iso = target.value;
		focusedExactText = null;
		value = iso;
		onchange?.(iso);
	}

	function openNativePicker(): void {
		if (disabled || !nativePickerEl) return;
		const picker = nativePickerEl as HTMLInputElement & { showPicker?: () => void };
		if (typeof picker.showPicker === 'function') {
			try {
				picker.showPicker();
				return;
			} catch {
				// Fall back to click/focus if showPicker is restricted
			}
		}
		nativePickerEl.focus();
		nativePickerEl.click();
	}
</script>

<div class="flex flex-col gap-1.5">
	{#if readonly}
		<label for={id} class="text-base font-semibold text-brand-ink">
			{label}
		</label>
		<input
			{id}
			type="text"
			readonly
			disabled
			value={readonlyDisplayValue}
			placeholder="—"
			class={inputClasses(cn(compact && 'px-3 py-2'))}
		/>
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<label for={id} class="text-base font-semibold text-brand-ink">
				{label}
			</label>

			<div
				class="inline-flex rounded-lg border-2 border-brand-border bg-brand-surface p-0.5"
				role="group"
				aria-label={label}
			>
				<button
					type="button"
					{disabled}
					aria-pressed={!yearOnlyMode}
					onclick={() => switchMode(false)}
					class={cn(
						'min-h-9 rounded-md px-2.5 py-1 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden',
						!yearOnlyMode ? 'bg-brand-primary text-white' : 'text-brand-ink hover:bg-brand-card'
					)}
				>
					{i18n.t('people.add.date.exactMode')}
				</button>
				<button
					type="button"
					{disabled}
					aria-pressed={yearOnlyMode}
					onclick={() => switchMode(true)}
					class={cn(
						'min-h-9 rounded-md px-2.5 py-1 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden',
						yearOnlyMode ? 'bg-brand-primary text-white' : 'text-brand-ink hover:bg-brand-card'
					)}
				>
					{i18n.t('people.add.date.yearOnlyMode')}
				</button>
			</div>
		</div>

		{#if yearOnlyMode}
			<input
				{id}
				type="text"
				inputmode="numeric"
				maxlength="5"
				value={yearDigitsValue}
				oninput={handleYearInput}
				{disabled}
				placeholder={i18n.t('people.add.date.yearPlaceholder')}
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={error ? `${id}-error` : undefined}
				class={inputClasses(cn(compact && 'px-3 py-2', error && 'border-brand-error-border'))}
			/>

			<label
				class={cn(
					'inline-flex min-h-11 items-center gap-2.5 text-base font-medium text-brand-ink select-none',
					disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
				)}
			>
				<input
					type="checkbox"
					checked={isApproximate}
					onchange={handleApproximateChange}
					{disabled}
					class="size-5 rounded border-2 border-brand-border accent-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden"
				/>
				<span>{i18n.t('people.add.date.approximateLabel')}</span>
			</label>
		{:else}
			<div class="relative flex items-center gap-2">
				<input
					{id}
					type="text"
					inputmode="numeric"
					maxlength="10"
					value={exactDisplayValue}
					oninput={handleExactTextInput}
					onblur={handleExactTextBlur}
					{disabled}
					placeholder={i18n.t('people.add.date.dmyPlaceholder')}
					aria-invalid={error ? 'true' : undefined}
					aria-describedby={error ? `${id}-error` : undefined}
					class={inputClasses(
						cn('flex-1', compact && 'px-3 py-2', error && 'border-brand-error-border')
					)}
				/>

				<input
					bind:this={nativePickerEl}
					type="date"
					max={todayIso}
					value={nativePickerValue}
					onchange={handleNativePickerChange}
					{disabled}
					tabindex="-1"
					aria-hidden="true"
					class="pointer-events-none absolute right-0 bottom-0 size-px opacity-0"
				/>

				<button
					type="button"
					{disabled}
					onclick={openNativePicker}
					aria-label={i18n.t('people.add.date.openPicker')}
					title={i18n.t('people.add.date.openPicker')}
					class="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl border-2 border-brand-border bg-brand-surface text-brand-ink transition-colors focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden enabled:cursor-pointer enabled:hover:border-brand-primary enabled:hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
				>
					<i class="bi bi-calendar3 text-lg leading-none" aria-hidden="true"></i>
				</button>
			</div>
		{/if}

		{#if showHint && !error}
			<p class="text-base leading-relaxed text-brand-muted">
				{i18n.t('people.add.date.hint')}
			</p>
		{/if}

		{#if error}
			<p id="{id}-error" role="alert" class="text-base font-medium text-brand-error-ink">
				{error}
			</p>
		{/if}
	{/if}
</div>
