<script lang="ts">
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type {
		ChangeRequestFilters,
		ChangeRequestPagination,
		ProjectedChangeRequest
	} from '../+page.server.js';
	import ChangeRequestsTable from '../_components/ChangeRequestsTable.svelte';

	interface Props {
		requests: ProjectedChangeRequest[];
	}

	let { requests }: Props = $props();

	setI18nContext(() => 'en');

	const pagination = $derived<ChangeRequestPagination>({
		page: 0,
		size: 20,
		totalElements: requests.length,
		totalPages: 1,
		first: true,
		last: true,
		sort: 'createdAt,desc'
	});

	const filters: ChangeRequestFilters = {
		status: 'ALL',
		type: 'ALL'
	};
</script>

<ChangeRequestsTable
	{requests}
	{pagination}
	{filters}
	submitting={false}
	ondetail={() => {}}
	onapprove={() => {}}
	onreject={() => {}}
	oncancel={() => {}}
/>
