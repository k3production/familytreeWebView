<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import SearchPersonView from './_components/SearchPersonView.svelte';
	import { SearchPersonState } from './search-person-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const pageState = new SearchPersonState({
		hasActiveFamily: () => data.activeFamilyId !== null,
		canAddPerson: () => data.canAddPerson,
		onUnauthorized: () => {
			void goto(resolve('/login'));
		},
		onOpenPerson: (personUrlId: string) => {
			void goto(resolve('/(app)/people/[id]', { id: personUrlId }));
		},
		onOpenTree: (personUrlId: string) => {
			void goto(resolve('/(app)/tree/[id]', { id: personUrlId }));
		},
		onAddPerson: () => {
			void goto(resolve('/(app)/people/add'));
		}
	});
</script>

<svelte:head>
	<title>{i18n.t('people.search.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<SearchPersonView
	state={pageState}
	hasAnyFamily={data.availableFamilies.length > 0}
	canCreateFamily={data.isGlobalAdmin}
/>
