<script lang="ts">
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getI18nContext } from '#lib/state/i18n.svelte.js';
	import { downloadPersonPrintout } from '#lib/utils/printout.js';
	import type { PageProps } from './$types';
	import TreeView from './_components/TreeView.svelte';
	import { TreePageState } from './tree-state.svelte.js';

	let { data }: PageProps = $props();

	const i18n = getI18nContext();

	const pageState = new TreePageState({
		getTree: () => data.tree,
		getFocusPersonId: () => data.focusPersonId,
		getFromProfile: () => data.fromProfile,
		onNavigateTree: (
			personId: string,
			upDepth: number,
			downDepth: number,
			focusPersonId?: string | null,
			fromProfile = false
		) => {
			const params = new SvelteURLSearchParams({
				up: String(upDepth),
				down: String(downDepth)
			});
			if (focusPersonId && focusPersonId !== personId) {
				params.set('focus', focusPersonId);
			}
			if (fromProfile) {
				params.set('from', 'profile');
			}
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void goto(`${resolve('/(app)/tree/[id]', { id: personId })}?${params.toString()}`);
		},
		onOpenProfile: (personId: string) => {
			void goto(resolve('/(app)/people/[id]', { id: personId }));
		}
	});

	async function handlePrintClassic(): Promise<void> {
		await downloadPersonPrintout({
			printoutPath: resolve('/(app)/people/[id]/printout', { id: data.tree.rootPersonId }),
			upDepth: data.tree.upDepth,
			downDepth: data.tree.downDepth,
			onUnauthorized: () => {
				void goto(resolve('/login'));
			}
		});
	}
</script>

<svelte:head>
	<title>{i18n.t('tree.pageTitle')} - {i18n.t('app.title')}</title>
</svelte:head>

{#key `${data.tree.rootPersonId}:${data.tree.upDepth}:${data.tree.downDepth}:${data.focusPersonId ?? ''}`}
	<TreeView state={pageState} onPrintClassic={handlePrintClassic} />
{/key}
