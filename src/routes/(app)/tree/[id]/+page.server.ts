import { error, redirect } from '@sveltejs/kit';
import { ApiError, getFamilyTree } from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import { decodePersonId } from '#lib/server/person-id.js';
import {
	DEFAULT_TREE_DOWN_DEPTH,
	DEFAULT_TREE_UP_DEPTH,
	parseTreeDepthParam,
	projectFamilyTree
} from '#lib/server/tree-projection.js';
import type { ProjectedFamilyTree } from '#lib/types/tree.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
	params,
	url,
	locals,
	cookies,
	setHeaders
}): Promise<{
	tree: ProjectedFamilyTree;
	focusPersonId: string | null;
	fromProfile: boolean;
	activeFamilyId: number;
}> => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	const activeFamilyId = locals.user.activeFamilyId;
	if (activeFamilyId === null) {
		error(403, 'An active family context is required to view a family tree.');
	}

	const personId = decodePersonId(params.id, activeFamilyId);
	if (personId === null) {
		error(404, 'Person not found.');
	}

	const upDepth = parseTreeDepthParam(url.searchParams.get('up'), DEFAULT_TREE_UP_DEPTH);
	const downDepth = parseTreeDepthParam(url.searchParams.get('down'), DEFAULT_TREE_DOWN_DEPTH);

	const rawFocus = url.searchParams.get('focus');
	const focusPersonId =
		rawFocus && decodePersonId(rawFocus, activeFamilyId) !== null ? rawFocus : null;
	const fromProfile = url.searchParams.get('from') === 'profile';

	setHeaders({
		'Cache-Control': 'no-store, private',
		Pragma: 'no-cache'
	});

	try {
		const rawTree = await getFamilyTree(locals.token, personId, { upDepth, downDepth });
		const tree = projectFamilyTree(rawTree, activeFamilyId, { upDepth, downDepth });
		return {
			tree,
			focusPersonId: focusPersonId && focusPersonId !== tree.rootPersonId ? focusPersonId : null,
			fromProfile,
			activeFamilyId
		};
	} catch (err) {
		if (err instanceof ApiError) {
			if (err.status === 401) {
				revokeToken(locals.token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}
			if (err.status === 403 || err.status === 404) {
				error(404, 'Person not found.');
			}
		}
		error(500, 'Unable to load family tree.');
	}
};
