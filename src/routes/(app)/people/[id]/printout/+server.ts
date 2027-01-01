import { json } from '@sveltejs/kit';
import { fetchPersonPrintoutPdf } from '#lib/server/api.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	requireActiveFamilyBff,
	requireAuthBff
} from '#lib/server/bff.js';
import { decodePersonId } from '#lib/server/person-id.js';
import {
	DEFAULT_TREE_DOWN_DEPTH,
	DEFAULT_TREE_UP_DEPTH,
	parseTreeDepthParam
} from '#lib/server/tree-projection.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	const personId = decodePersonId(params.id, auth.user.activeFamilyId);
	if (personId === null) {
		return json({ code: 'NOT_FOUND', message: 'Person not found.' }, { status: 404 });
	}

	const rawUp = url.searchParams.get('up');
	const rawDown = url.searchParams.get('down');
	const upDepth = rawUp !== null ? parseTreeDepthParam(rawUp, DEFAULT_TREE_UP_DEPTH) : undefined;
	const downDepth =
		rawDown !== null ? parseTreeDepthParam(rawDown, DEFAULT_TREE_DOWN_DEPTH) : undefined;
	const download = url.searchParams.get('download') !== 'false';

	try {
		const { body } = await fetchPersonPrintoutPdf(auth.token, personId, {
			upDepth,
			downDepth,
			download
		});

		const disposition = download
			? 'attachment; filename="family-tree-printout.pdf"'
			: 'inline; filename="family-tree-printout.pdf"';

		return new Response(body, {
			status: 200,
			headers: {
				'Content-Type': 'application/pdf',
				'Content-Disposition': disposition,
				'Cache-Control': 'private, no-store',
				Pragma: 'no-cache',
				'X-Content-Type-Options': 'nosniff'
			}
		});
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
