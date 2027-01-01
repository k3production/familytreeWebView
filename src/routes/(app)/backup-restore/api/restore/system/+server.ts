import { json } from '@sveltejs/kit';
import { restoreSystemBackup } from '#lib/server/api.js';
import { clearAuthCookie, revokeToken } from '#lib/server/auth.js';
import { assertSameOrigin, mapApiErrorToBffResponse, requireAuthBff } from '#lib/server/bff.js';
import {
	extractValidatedZipFile,
	projectBackupJob,
	projectBackupRestoreResult,
	requireSystemBackupAdminBff
} from '../../../backup-bff.server.js';
import type { ProjectedRestoreStartResponse } from '../../../backup-helpers.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const roleError = requireSystemBackupAdminBff(auth.user);
	if (roleError) return roleError;

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return json(
			{ code: 'VALIDATION_ERROR', message: 'Invalid multipart upload.' },
			{ status: 400 }
		);
	}

	const fileResult = await extractValidatedZipFile(formData);
	if (!fileResult.ok) return fileResult.response;

	try {
		const outcome = await restoreSystemBackup(auth.token, fileResult.file, {
			async: true
		});

		if (!outcome.async && outcome.result.reauthenticationRequired) {
			revokeToken(auth.token);
			clearAuthCookie(cookies);
		}

		const payload: ProjectedRestoreStartResponse = outcome.async
			? { async: true, job: projectBackupJob(outcome.job) }
			: { async: false, result: projectBackupRestoreResult(outcome.result) };

		return json(payload, {
			status: outcome.async ? 202 : 200,
			headers: {
				'Cache-Control': 'private, no-store',
				Pragma: 'no-cache'
			}
		});
	} catch (err) {
		return mapApiErrorToBffResponse(err, auth.token, cookies);
	}
};
