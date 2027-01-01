import { exportFamilyBackupStream } from '#lib/server/api.js';
import {
	assertSameOrigin,
	mapApiErrorToBffResponse,
	requireActiveFamilyBff,
	requireAuthBff
} from '#lib/server/bff.js';
import { requireBackupAdminBff } from '../../../backup-bff.server.js';
import { sanitizeDownloadFilename } from '../../../backup-helpers.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const roleError = requireBackupAdminBff(auth.user);
	if (roleError) return roleError;

	const familyError = requireActiveFamilyBff(auth.user);
	if (familyError) return familyError;

	try {
		const streamResult = await exportFamilyBackupStream(auth.token);
		const filename = sanitizeDownloadFilename(
			streamResult.contentDisposition,
			'familytree-family-backup.zip'
		);

		const headers = new Headers({
			'Content-Type': 'application/zip',
			'Content-Disposition': `attachment; filename="${filename}"`,
			'Cache-Control': 'private, no-store',
			Pragma: 'no-cache',
			'X-Content-Type-Options': 'nosniff'
		});

		if (streamResult.contentLength) {
			headers.set('Content-Length', streamResult.contentLength);
		}

		return new Response(streamResult.body, {
			status: 200,
			headers
		});
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
