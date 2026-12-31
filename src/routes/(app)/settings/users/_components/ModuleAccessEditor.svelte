<script lang="ts">
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ControllerModule, UserRole } from '#lib/types/api.js';
	import { cn } from '#lib/utils/cn.js';
	import {
		CONTROLLER_MODULES,
		type ModuleAccessSelection,
		type ModuleAccessState
	} from '../user-access.js';

	interface Props {
		role: UserRole;
		access: ModuleAccessState;
		disabled?: boolean;
		onchange: (mod: ControllerModule, level: ModuleAccessSelection) => void;
	}

	let { role, access, disabled = false, onchange }: Props = $props();

	const i18n = getI18nContext();

	const MODULE_LABELS: Record<ControllerModule, { name: TranslationKey; desc: TranslationKey }> = {
		PERSON: {
			name: 'users.module.PERSON.name',
			desc: 'users.module.PERSON.desc'
		},
		RELATIONSHIP: {
			name: 'users.module.RELATIONSHIP.name',
			desc: 'users.module.RELATIONSHIP.desc'
		},
		TREE: {
			name: 'users.module.TREE.name',
			desc: 'users.module.TREE.desc'
		},
		PERSON_PII: {
			name: 'users.module.PERSON_PII.name',
			desc: 'users.module.PERSON_PII.desc'
		},
		PHOTO: {
			name: 'users.module.PHOTO.name',
			desc: 'users.module.PHOTO.desc'
		},
		ADDITIONAL_FIELD: {
			name: 'users.module.ADDITIONAL_FIELD.name',
			desc: 'users.module.ADDITIONAL_FIELD.desc'
		}
	};

	const LEVELS: readonly { value: ModuleAccessSelection; labelKey: TranslationKey }[] = [
		{ value: 'NONE', labelKey: 'users.access.NONE' },
		{ value: 'READ', labelKey: 'users.access.READ' },
		{ value: 'READ_WRITE', labelKey: 'users.access.READ_WRITE' }
	];
</script>

<div class="flex flex-col gap-3">
	<div>
		<h3 class="text-lg font-bold text-brand-ink">{i18n.t('users.form.moduleAccessHeading')}</h3>
		<p class="mt-0.5 text-base leading-relaxed text-brand-muted">
			{role === 'USER'
				? i18n.t('users.form.moduleAccessHintUser')
				: i18n.t('users.form.moduleAccessHintAdmin')}
		</p>
	</div>

	{#if role !== 'USER'}
		<div
			class="flex items-start gap-3 rounded-xl border-2 border-brand-border bg-brand-surface p-4 text-base text-brand-ink"
		>
			<i class="bi bi-shield-check mt-0.5 shrink-0 text-xl text-brand-primary" aria-hidden="true"
			></i>
			<p class="leading-relaxed">{i18n.t('users.form.fullAccessNotice')}</p>
		</div>
	{:else}
		<div class="flex flex-col divide-y divide-brand-border rounded-xl border-2 border-brand-border">
			{#each CONTROLLER_MODULES as mod (mod)}
				{@const selected = access[mod]}
				<fieldset class="flex flex-col gap-3 p-4 odd:bg-brand-card even:bg-brand-surface">
					<legend class="text-base font-semibold text-brand-ink">
						{i18n.t(MODULE_LABELS[mod].name)}
					</legend>
					<p class="-mt-1 text-base leading-relaxed text-brand-muted">
						{i18n.t(MODULE_LABELS[mod].desc)}
					</p>
					<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
						{#each LEVELS as level (level.value)}
							{@const isChecked = selected === level.value}
							<label
								class={cn(
									'flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-base font-medium transition-colors focus-within:ring-4 focus-within:ring-brand-primary/25 motion-reduce:transition-none',
									isChecked
										? 'border-brand-primary bg-brand-card text-brand-ink'
										: 'border-brand-border bg-brand-card/70 text-brand-muted hover:border-brand-ink'
								)}
							>
								<input
									type="radio"
									name="access_{mod}"
									value={level.value}
									checked={isChecked}
									{disabled}
									onchange={() => onchange(mod, level.value)}
									class="size-5 shrink-0 accent-brand-primary"
								/>
								<span>{i18n.t(level.labelKey)}</span>
							</label>
						{/each}
					</div>
				</fieldset>
			{/each}
		</div>
	{/if}
</div>
