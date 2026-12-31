<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import type { ProjectedFamilyTree } from '#lib/types/tree.js';
	import FanChartCanvas from '../_components/FanChartCanvas.svelte';

	interface Props {
		tree: ProjectedFamilyTree;
		focusPersonId?: string | null;
		selectedPersonId?: string | null;
		locale?: Locale;
		onselect: (personId: string) => void;
	}

	let {
		tree,
		focusPersonId = null,
		selectedPersonId = null,
		locale = 'en',
		onselect
	}: Props = $props();

	setI18nContext(() => locale);
</script>

<FanChartCanvas {tree} {focusPersonId} {selectedPersonId} {onselect} />
