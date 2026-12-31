<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import type { PageProps } from './$types';
	import AddMemberView from './_components/AddMemberView.svelte';
	import { AddMemberState } from './add-member-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const pageState = new AddMemberState({
		canUploadPhoto: () => data.canUploadPhoto,
		hasActiveFamily: () => data.activeFamilyId !== null,
		onUnauthorized: () => {
			void goto(resolve('/login'));
		},
		onNavigateAway: () => {
			void goto(resolve('/(app)'));
		}
	});
</script>

<svelte:head>
	<title>{i18n.t('people.add.heading')} - {i18n.t('app.title')}</title>
</svelte:head>

<AddMemberView
	state={pageState}
	canManageUsers={data.canManageUsers}
	hasAnyFamily={data.availableFamilies.length > 0}
	canCreateFamily={data.isGlobalAdmin}
/>
