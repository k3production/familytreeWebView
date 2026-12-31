<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '#lib/components/ui/Alert.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { FamilyMembershipRole } from '#lib/types/api.js';
	import { cn } from '#lib/utils/cn.js';
	import type { PendingFamilySelection } from '../+page.server.js';

	interface Props {
		pending: PendingFamilySelection;
		submittedFamily: string | null;
		activeErrorKey: TranslationKey | null;
	}

	let { pending, submittedFamily, activeErrorKey }: Props = $props();

	const i18n = getI18nContext();

	const ROLE_LABEL_KEYS: Record<FamilyMembershipRole, TranslationKey> = {
		FAMILY_ADMIN: 'login.family.role.FAMILY_ADMIN',
		USER: 'login.family.role.USER'
	};

	let submitting = $state(false);
	let userSelectedFamily = $state<string | null>(null);

	const defaultSelectedFamily = $derived.by(() => {
		if (submittedFamily) {
			return submittedFamily;
		}
		if (pending.isGlobalAdmin) {
			return 'global';
		}
		if (pending.families.length > 0) {
			return String(pending.families[0].id);
		}
		return '';
	});

	const selectedFamily = $derived(userSelectedFamily ?? defaultSelectedFamily);
</script>

<header class="mb-6 text-center">
	<h1 id="login-heading" class="text-2xl leading-snug font-bold text-brand-ink sm:text-3xl">
		{i18n.t('login.family.heading')}
	</h1>
	<p class="mt-2 text-base leading-relaxed text-brand-muted">
		{pending.isGlobalAdmin
			? i18n.t('login.family.subtitleAdmin')
			: i18n.t('login.family.subtitleUser')}
	</p>
	<p
		class="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-surface px-4 py-1.5 text-base font-medium text-brand-ink"
	>
		<i class="bi bi-person-circle text-lg text-brand-primary" aria-hidden="true"></i>
		<span>{i18n.t('login.family.signedInAs')}: <strong>{pending.username}</strong></span>
	</p>
</header>

{#if activeErrorKey}
	<Alert class="mb-6">
		<p>{i18n.t(activeErrorKey)}</p>
	</Alert>
{/if}

<form
	method="POST"
	action="?/selectFamily"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			await update();
		};
	}}
	class="flex flex-col gap-5"
>
	<fieldset class="flex flex-col gap-3">
		<legend class="mb-1 text-base font-semibold text-brand-ink">
			{i18n.t('login.family.listLegend')}
		</legend>

		{#if pending.isGlobalAdmin}
			{@const isGlobalSelected = selectedFamily === 'global'}
			<label
				class={cn(
					'flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors focus-within:ring-4 focus-within:ring-brand-primary/25 motion-reduce:transition-none',
					isGlobalSelected
						? 'border-brand-primary bg-brand-surface'
						: 'border-brand-border bg-brand-card hover:border-brand-ink'
				)}
			>
				<input
					type="radio"
					name="familyId"
					value="global"
					checked={isGlobalSelected}
					disabled={submitting}
					onchange={() => (userSelectedFamily = 'global')}
					class="mt-1 size-5 shrink-0 accent-brand-primary"
				/>
				<span class="min-w-0 flex-1">
					<span class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-lg leading-snug font-semibold text-brand-ink">
							{i18n.t('login.family.globalOption')}
						</span>
						<span
							class="rounded-lg border border-brand-border bg-brand-card px-2.5 py-0.5 text-base font-medium text-brand-muted"
						>
							{i18n.t('users.role.ADMIN')}
						</span>
					</span>
					<span class="mt-1 block text-base leading-relaxed text-brand-muted">
						{i18n.t('login.family.globalDescription')}
					</span>
				</span>
			</label>
		{/if}

		{#each pending.families as family (family.id)}
			{@const optionValue = String(family.id)}
			{@const isSelected = selectedFamily === optionValue}
			<label
				class={cn(
					'flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors focus-within:ring-4 focus-within:ring-brand-primary/25 motion-reduce:transition-none',
					isSelected
						? 'border-brand-primary bg-brand-surface'
						: 'border-brand-border bg-brand-card hover:border-brand-ink'
				)}
			>
				<input
					type="radio"
					name="familyId"
					value={optionValue}
					checked={isSelected}
					disabled={submitting}
					onchange={() => (userSelectedFamily = optionValue)}
					class="mt-1 size-5 shrink-0 accent-brand-primary"
				/>
				<span class="min-w-0 flex-1">
					<span class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-lg leading-snug font-semibold text-brand-ink">
							{family.name}
						</span>
						{#if family.role}
							<span
								class="rounded-lg border border-brand-border bg-brand-card px-2.5 py-0.5 text-base font-medium text-brand-muted"
							>
								{i18n.t(ROLE_LABEL_KEYS[family.role])}
							</span>
						{/if}
					</span>
				</span>
			</label>
		{/each}
	</fieldset>

	<Button
		type="submit"
		size="lg"
		fullWidth
		disabled={submitting || !selectedFamily}
		title={submitting ? i18n.t('login.family.submitting') : i18n.t('login.family.submit')}
		class="mt-2 py-3.5"
	>
		<i class="bi bi-box-arrow-in-right text-xl leading-none" aria-hidden="true"></i>
		<span class="sr-only sm:not-sr-only">
			{submitting ? i18n.t('login.family.submitting') : i18n.t('login.family.submit')}
		</span>
	</Button>
</form>

<form
	method="POST"
	action="?/cancelFamilySelection"
	use:enhance={() => {
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			userSelectedFamily = null;
			await update();
		};
	}}
	class="mt-4"
>
	<Button
		type="submit"
		variant="secondary"
		size="lg"
		fullWidth
		disabled={submitting}
		title={i18n.t('login.family.backToLogin')}
		class="bg-brand-card hover:bg-brand-surface sm:px-5"
	>
		<i class="bi bi-arrow-left text-lg leading-none" aria-hidden="true"></i>
		<span class="sr-only sm:not-sr-only">{i18n.t('login.family.backToLogin')}</span>
	</Button>
</form>
