<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedFamilyTree } from '#lib/types/tree.js';
	import { TreePageState } from '../tree-state.svelte.js';
	import TreeListView from '../_components/TreeListView.svelte';

	interface Props {
		tree: ProjectedFamilyTree;
		locale?: Locale;
	}

	let { tree, locale = 'en' }: Props = $props();

	setI18nContext(() => locale);

	const pageState = new TreePageState({
		getTree: () => tree,
		onNavigateTree: () => {},
		onOpenProfile: () => {}
	});
</script>

<TreeListView state={pageState} />
