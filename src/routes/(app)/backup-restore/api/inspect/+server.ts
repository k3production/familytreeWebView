import { json } from '@sveltejs/kit';
import { inspectBackupArchive } from '#lib/server/api.js';
import { assertSameOrigin, mapApiErrorToBffResponse, requireAuthBff } from '#lib/server/bff.js';
import {
	extractValidatedZipFile,
	projectBackupInspect,
	requireBackupAdminBff
} from '../../backup-bff.server.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url, locals, cookies }) => {
	const originError = assertSameOrigin(request, url);
	if (originError) return originError;

	const auth = requireAuthBff(locals);
	if (!auth.ok) return auth.response;

	const roleError = requireBackupAdminBff(auth.user);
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
		const inspectResponse = await inspectBackupArchive(auth.token, fileResult.file);
		return json(projectBackupInspect(inspectResponse), {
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
