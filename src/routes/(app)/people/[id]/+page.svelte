<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import PersonDetailView from './_components/PersonDetailView.svelte';
	import { PersonDetailState } from './person-detail-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const pageState = $derived(
		new PersonDetailState({
			person: data.person,
			parents: data.parents,
			children: data.children,
			partnerships: data.partnerships,
			canEdit: () => data.canEdit,
			canUploadPhoto: () => data.canUploadPhoto,
			hasActiveFamily: () => data.activeFamilyId !== null,
			onUnauthorized: () => {
				void goto(resolve('/login'));
			},
			onOpenRelatedPerson: (relatedId: number) => {
				void goto(resolve('/(app)/people/[id]', { id: String(relatedId) }));
			}
		})
	);
</script>

<svelte:head>
	<title>{i18n.t('people.detail.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<PersonDetailView state={pageState} />
