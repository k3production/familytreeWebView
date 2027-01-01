<script lang="ts">
	import type { Locale } from '#lib/i18n/messages.js';
	import { setI18nContext } from '#lib/state/i18n.svelte.js';
	import TreeView from '../_components/TreeView.svelte';
	import type { TreePageState } from '../tree-state.svelte.js';

	interface Props {
		state: TreePageState;
		locale?: Locale;
		onPrintClassic?: () => Promise<void> | void;
		onExportChartPdf?: () => Promise<void> | void;
	}

	let { state: pageState, locale = 'en', onPrintClassic, onExportChartPdf }: Props = $props();

	setI18nContext(() => locale);
</script>

<TreeView state={pageState} {onPrintClassic} {onExportChartPdf} />
