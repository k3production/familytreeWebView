import { json } from '@sveltejs/kit';
import { getBackupJob } from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import { assertSameOrigin, mapApiErrorToBffResponse, requireAuthBff } from '#lib/server/bff.js';
import { projectBackupJob, requireBackupAdminBff } from '../../../backup-bff.server.js';
import { isValidBackupJobId } from '../../../backup-helpers.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const roleError = requireBackupAdminBff(auth.user);
	if (roleError) return roleError;

	if (!isValidBackupJobId(params.jobId)) {
		return json({ code: 'NOT_FOUND', message: 'Restore job not found.' }, { status: 404 });
	}

	try {
		const job = await getBackupJob(auth.token, params.jobId.trim());
		const projected = projectBackupJob(job);

		if (projected.status === 'COMPLETED' && projected.result?.reauthenticationRequired) {
			revokeToken(auth.token);
			clearAuthCookie(cookies);
		}

		return json(projected, {
			status: 200,
			headers: {
				'Cache-Control': 'private, no-store',
				Pragma: 'no-cache'
			}
		});
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
