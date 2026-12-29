<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { AdditionalFieldScope, AdditionalFieldType } from '#lib/types/api.js';
	import { cn } from '#lib/utils/cn.js';
	import type { ProjectedAdditionalField } from '../+page.server.js';

	interface Props {
		fields: ProjectedAdditionalField[];
		isGlobalAdmin: boolean;
		onedit: (field: ProjectedAdditionalField) => void;
		ondelete: (field: ProjectedAdditionalField) => void;
	}

	let { fields, isGlobalAdmin, onedit, ondelete }: Props = $props();

	const i18n = getI18nContext();

	const FIELD_TYPE_LABEL_KEYS: Record<AdditionalFieldType, TranslationKey> = {
		STRING: 'additionalInfo.type.STRING',
		NUMBER: 'additionalInfo.type.NUMBER',
		DATE: 'additionalInfo.type.DATE'
	};

	const SCOPE_LABEL_KEYS: Record<AdditionalFieldScope, TranslationKey> = {
		GLOBAL: 'additionalInfo.scope.GLOBAL',
		FAMILY: 'additionalInfo.scope.FAMILY'
	};

	function getFieldTypeLabel(fieldType: AdditionalFieldType): string {
		const key = FIELD_TYPE_LABEL_KEYS[fieldType];
		return key ? i18n.t(key) : fieldType;
	}

	function getScopeLabel(scope: AdditionalFieldScope): string {
		const key = SCOPE_LABEL_KEYS[scope];
		return key ? i18n.t(key) : scope;
	}

	function canModifyField(field: ProjectedAdditionalField): boolean {
		return field.scope === 'GLOBAL' ? isGlobalAdmin : true;
	}
</script>

<div
	aria-label={i18n.t('additionalInfo.listLabel')}
	class="overflow-hidden rounded-2xl border-2 border-brand-border bg-brand-card shadow-xs"
>
	<!-- Desktop column headers -->
	<div
		aria-hidden="true"
		class="hidden border-b-2 border-brand-border bg-brand-primary px-6 py-3.5 text-base font-semibold text-white lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
	>
		<div class="lg:col-span-1">{i18n.t('additionalInfo.col.id')}</div>
		<div class="lg:col-span-2">{i18n.t('additionalInfo.col.name')}</div>
		<div class="lg:col-span-3">{i18n.t('additionalInfo.col.displayName')}</div>
		<div class="lg:col-span-1">{i18n.t('additionalInfo.col.fieldType')}</div>
		<div class="lg:col-span-2">{i18n.t('additionalInfo.col.sensitive')}</div>
		<div class="lg:col-span-1">{i18n.t('additionalInfo.col.scope')}</div>
		<div class="text-right lg:col-span-2">{i18n.t('additionalInfo.col.actions')}</div>
	</div>

	<ul class="divide-y divide-brand-border">
		{#each fields as field (field.id)}
			{@const editable = canModifyField(field)}
			<li
				class="grid grid-cols-1 gap-3 px-5 py-4 text-lg leading-relaxed odd:bg-brand-card even:bg-brand-surface sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:items-center lg:gap-4"
			>
				<div class="flex flex-col lg:col-span-1">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.id')}
					</span>
					<span class="font-mono text-base font-semibold text-brand-ink">{field.id}</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.name')}
					</span>
					<span class="font-mono text-base wrap-break-word text-brand-ink">{field.name}</span>
				</div>

				<div class="flex flex-col lg:col-span-3">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.displayName')}
					</span>
					<span class="font-medium wrap-break-word text-brand-ink">{field.displayName}</span>
				</div>

				<div class="flex flex-col lg:col-span-1">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.fieldType')}
					</span>
					<span
						class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-primary"
					>
						<span>{getFieldTypeLabel(field.fieldType)}</span>
					</span>
				</div>

				<div class="flex flex-col lg:col-span-2">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.sensitive')}
					</span>
					<span
						class={cn(
							'inline-flex w-fit items-center gap-1.5 rounded-lg border px-2.5 py-1 text-base font-semibold',
							field.sensitive
								? 'border-brand-error-border bg-brand-error-bg text-brand-error-ink'
								: 'border-brand-border bg-brand-card text-brand-muted'
						)}
					>
						<i
							class="bi {field.sensitive ? 'bi-shield-lock' : 'bi-unlock'} text-base leading-none"
							aria-hidden="true"
						></i>
						<span>
							{field.sensitive
								? i18n.t('additionalInfo.sensitive.yes')
								: i18n.t('additionalInfo.sensitive.no')}
						</span>
					</span>
				</div>

				<div class="flex flex-col lg:col-span-1">
					<span class="text-base font-semibold text-brand-muted lg:sr-only">
						{i18n.t('additionalInfo.col.scope')}
					</span>
					<span
						class="inline-flex w-fit items-center gap-1.5 rounded-lg border border-brand-border bg-brand-card px-2.5 py-1 text-base font-semibold text-brand-ink"
					>
						<i
							class="bi {field.scope === 'GLOBAL'
								? 'bi-globe2'
								: 'bi-people'} text-base leading-none text-brand-primary"
							aria-hidden="true"
						></i>
						<span>{getScopeLabel(field.scope)}</span>
					</span>
				</div>

				<!-- Row Edit & Delete Actions -->
				<div
					class="flex flex-wrap items-center gap-2 pt-2 md:col-span-2 lg:col-span-2 lg:justify-end lg:pt-0"
				>
					<Button
						variant="outline-primary"
						disabled={!editable}
						onclick={() => onedit(field)}
						title={i18n.t('additionalInfo.action.edit')}
						class="sm:px-3"
					>
						<i class="bi bi-pencil-square text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
							{i18n.t('additionalInfo.action.edit')}
						</span>
					</Button>

					<Button
						variant="danger-outline"
						disabled={!editable}
						onclick={() => ondelete(field)}
						title={i18n.t('additionalInfo.action.delete')}
						class="sm:px-3"
					>
						<i class="bi bi-trash text-lg leading-none" aria-hidden="true"></i>
						<span class="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">
							{i18n.t('additionalInfo.action.delete')}
						</span>
					</Button>
				</div>
			</li>
		{/each}
	</ul>
</div>
