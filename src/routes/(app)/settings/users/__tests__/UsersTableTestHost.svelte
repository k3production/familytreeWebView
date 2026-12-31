<script lang="ts">
	import type { SubmitFunction } from '$app/forms';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedUser, UserPagination } from '../+page.server.js';
	import UsersTable from '../_components/UsersTable.svelte';

	interface Props {
		users: ProjectedUser[];
		isGlobalAdmin: boolean;
	}

	let { users, isGlobalAdmin }: Props = $props();

	setI18nContext(() => 'en');

	const pagination = $derived<UserPagination>({
		page: 0,
		size: 20,
		totalElements: users.length,
		totalPages: 1,
		first: true,
		last: true,
		sort: 'username,asc'
	});

	const noopEnhance: SubmitFunction = () => async () => {};
</script>

<UsersTable
	{users}
	{pagination}
	{isGlobalAdmin}
	submitting={false}
	onedit={() => {}}
	onreset={() => {}}
	ondisable={() => {}}
	ondelete={() => {}}
	onenhance={noopEnhance}
/>
