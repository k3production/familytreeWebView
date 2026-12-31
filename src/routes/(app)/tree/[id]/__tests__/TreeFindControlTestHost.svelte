<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedTreeNode } from '#lib/types/tree.js';
	import TreeFindControl from '../_components/TreeFindControl.svelte';

	interface Props {
		nodes: readonly ProjectedTreeNode[];
		locale?: Locale;
		onclose: () => void;
		onjump: (personId: string) => void;
	}

	let { nodes, locale = 'en', onclose, onjump }: Props = $props();

	setI18nContext(() => locale);
</script>

<TreeFindControl {nodes} {onclose} {onjump} />
