import { error, redirect } from '@sveltejs/kit';
import { isBackupAdmin, isSystemBackupAdmin } from './backup-bff.server.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({
	locals
}): {
	isGlobalAdmin: boolean;
	activeFamilyId: number | null;
} => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	if (!isBackupAdmin(locals.user)) {
		error(403, 'Administrator access is required to manage backups and restores.');
	}

	return {
		isGlobalAdmin: isSystemBackupAdmin(locals.user),
		activeFamilyId: locals.user.activeFamilyId
	};
};
