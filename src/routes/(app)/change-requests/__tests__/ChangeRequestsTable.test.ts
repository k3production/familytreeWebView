import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { ProjectedChangeRequest } from '../+page.server.js';
import ChangeRequestsTableTestHost from './ChangeRequestsTableTestHost.svelte';

afterEach(() => {
	cleanup();
});

function buildRequests(): ProjectedChangeRequest[] {
	return [
		{
			id: 1,
			requestType: 'PERSON_UPDATE',
			status: 'PENDING',
			targetPersonName: 'Budi Santoso',
			secondaryPersonName: null,
			payloadEntries: [{ key: 'fullName', value: 'Budi Santoso Jr.' }],
			hasStagedPhoto: false,
			requestedByUsername: 'siti.user',
			reviewedByUsername: null,
			reviewComment: null,
			createdAt: '2026-12-31T01:00:00Z',
			reviewedAt: null
		},
		{
			id: 2,
			requestType: 'PHOTO_UPLOAD',
			status: 'APPROVED',
			targetPersonName: 'Rina Wijaya',
			secondaryPersonName: null,
			payloadEntries: [],
			hasStagedPhoto: false,
			requestedByUsername: 'siti.user',
			reviewedByUsername: 'admin',
			reviewComment: 'Looks good',
			createdAt: '2026-12-30T01:00:00Z',
			reviewedAt: '2026-12-30T02:00:00Z'
		}
	];
}

describe('ChangeRequestsTable', () => {
	it('shows Approve, Reject, and Cancel buttons only for PENDING requests while keeping Details for all', () => {
		render(ChangeRequestsTableTestHost, {
			requests: buildRequests()
		});

		expect(screen.getAllByRole('button', { name: /^Details$/i })).toHaveLength(2);
		expect(screen.getAllByRole('button', { name: /^Approve$/i })).toHaveLength(1);
		expect(screen.getAllByRole('button', { name: /^Reject$/i })).toHaveLength(1);
		expect(screen.getAllByRole('button', { name: /^Cancel$/i })).toHaveLength(1);
	});
});
