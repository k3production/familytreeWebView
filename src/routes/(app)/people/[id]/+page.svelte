<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { TranslationKey } from '#lib/i18n/messages.js';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import PersonDetailView from './_components/PersonDetailView.svelte';
	import { PersonDetailState } from './person-detail-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	let postRefreshSuccessPersonId = $state<number | null>(null);
	let postRefreshSuggestionBanner = $state<{
		personId: number;
		key: TranslationKey;
	} | null>(null);

	const pageState = $derived(
		new PersonDetailState({
			person: data.person,
			parents: data.parents,
			children: data.children,
			partnerships: data.partnerships,
			siblings: data.siblings,
			suggestions: data.suggestions,
			canEdit: () => data.canEdit,
			canUploadPhoto: () => data.canUploadPhoto,
			canEditRelationships: () => data.canEditRelationships,
			hasActiveFamily: () => data.activeFamilyId !== null,
			initialBannerSuccess: untrack(() => postRefreshSuccessPersonId === data.person.id),
			initialSuggestionBannerKey: untrack(() =>
				postRefreshSuggestionBanner?.personId === data.person.id
					? postRefreshSuggestionBanner.key
					: null
			),
			onUnauthorized: () => {
				void goto(resolve('/login'));
			},
			onOpenRelatedPerson: (relatedUrlId: string) => {
				postRefreshSuccessPersonId = null;
				postRefreshSuggestionBanner = null;
				void goto(resolve('/(app)/people/[id]', { id: relatedUrlId }));
			},
			onParentsChanged: async (source) => {
				if (source === 'save') {
					postRefreshSuccessPersonId = data.person.id;
					postRefreshSuggestionBanner = null;
				} else {
					postRefreshSuccessPersonId = null;
					postRefreshSuggestionBanner = {
						personId: data.person.id,
						key: 'people.detail.suggestions.appliedSuccess'
					};
				}
				await invalidateAll();
				postRefreshSuccessPersonId = null;
				postRefreshSuggestionBanner = null;
			}
		})
	);
	function handleOpenTree(): void {
		if (!page.params.id) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/(app)/tree/[id]', { id: page.params.id })}?from=profile`);
	}

	async function handlePrint(): Promise<void> {
		if (!page.params.id) return;
		const printoutPath = resolve('/(app)/people/[id]/printout', { id: page.params.id });
		const response = await fetch(`${printoutPath}?download=true`, {
			method: 'GET',
			headers: { Accept: 'application/pdf' }
		});
		if (response.status === 401) {
			void goto(resolve('/login'));
			return;
		}
		if (!response.ok) {
			throw new Error(`Printout request failed with status ${response.status}`);
		}
		const blob = await response.blob();
		const blobUrl = URL.createObjectURL(blob);
		try {
			const link = document.createElement('a');
			link.href = blobUrl;
			link.download = 'family-tree-printout.pdf';
			document.body.appendChild(link);
			link.click();
			link.remove();
		} finally {
			URL.revokeObjectURL(blobUrl);
		}
	}
</script>

<svelte:head>
	<title>{i18n.t('people.detail.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

{#key data.person.id}
	<PersonDetailView state={pageState} onOpenTree={handleOpenTree} onPrint={handlePrint} />
{/key}
