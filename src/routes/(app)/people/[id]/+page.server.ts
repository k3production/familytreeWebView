import { error, redirect } from '@sveltejs/kit';
import {
	ApiError,
	getCurrentUser,
	getPersonById,
	getPersonChildren,
	getPersonParents,
	getPersonPartnerships
} from '#lib/server/api.js';
import {
	clearAuthCookie,
	hasPersonWriteAccess,
	hasPhotoWriteAccess,
	revokeToken
} from '#lib/server/auth.js';
import { parsePositiveIntId, projectPersonSummary } from '#lib/server/bff.js';
import type { PersonResponse } from '#lib/types/api.js';
import type {
	ProjectedPersonDetail,
	ProjectedPersonParentChild,
	ProjectedPersonPartnership,
	ProjectedPersonSummary
} from '#lib/types/people.js';
import type { PageServerLoad } from './$types';

function projectPersonDetail(person: PersonResponse): ProjectedPersonDetail {
	const primaryPhoto =
		person.photos?.find((p) => p.primary) ?? (person.photos && person.photos[0]) ?? null;

	return {
		id: person.id,
		fullName: person.fullName,
		dateOfBirth: typeof person.dateOfBirth === 'string' ? person.dateOfBirth : '',
		dateOfDeath: typeof person.dateOfDeath === 'string' ? person.dateOfDeath : '',
		placeOfBirth: typeof person.placeOfBirth === 'string' ? person.placeOfBirth : '',
		sex: person.sex === 'M' || person.sex === 'F' ? person.sex : '',
		alias: typeof person.alias === 'string' ? person.alias : '',
		address: typeof person.address === 'string' ? person.address : '',
		piiVisibility: person.piiVisibility ?? 'MASKED',
		photoId: primaryPhoto ? primaryPhoto.id : null
	};
}

function fallbackSummary(id: number): ProjectedPersonSummary {
	return {
		id,
		fullName: `#${id}`,
		dateOfBirth: null,
		sex: null,
		alias: null
	};
}

export const load: PageServerLoad = async ({
	params,
	locals,
	cookies
}): Promise<{
	person: ProjectedPersonDetail;
	parents: ProjectedPersonParentChild[];
	children: ProjectedPersonParentChild[];
	partnerships: ProjectedPersonPartnership[];
	canEdit: boolean;
	canUploadPhoto: boolean;
	activeFamilyId: number | null;
}> => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	const personId = parsePositiveIntId(params.id);
	if (personId === null) {
		error(404, 'Person not found.');
	}

	let canEdit = hasPersonWriteAccess(locals.user);
	let canUploadPhoto = hasPhotoWriteAccess(locals.user);

	if (!canEdit || !canUploadPhoto) {
		try {
			const currentUser = await getCurrentUser(locals.token);
			canEdit = canEdit || hasPersonWriteAccess(locals.user, currentUser.controllerAccess);
			canUploadPhoto =
				canUploadPhoto || hasPhotoWriteAccess(locals.user, currentUser.controllerAccess);
		} catch (err) {
			if (err instanceof ApiError && err.status === 401) {
				revokeToken(locals.token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}
		}
	}

	const token = locals.token;

	try {
		const [personRes, parentsRes, childrenRes, partnershipsRes] = await Promise.all([
			getPersonById(token, personId),
			getPersonParents(token, personId).catch(() => []),
			getPersonChildren(token, personId).catch(() => []),
			getPersonPartnerships(token, personId).catch(() => [])
		]);

		const relatedIds = new Set<number>();
		for (const p of parentsRes) relatedIds.add(p.parentId);
		for (const c of childrenRes) relatedIds.add(c.childId);
		for (const pr of partnershipsRes) {
			const otherId = pr.personAId === personId ? pr.personBId : pr.personAId;
			relatedIds.add(otherId);
		}

		const summaryMap = new Map<number, ProjectedPersonSummary>();
		await Promise.all(
			[...relatedIds].map(async (relPersonId) => {
				try {
					const related = await getPersonById(token, relPersonId);
					summaryMap.set(relPersonId, projectPersonSummary(related));
				} catch {
					summaryMap.set(relPersonId, fallbackSummary(relPersonId));
				}
			})
		);

		const parents: ProjectedPersonParentChild[] = parentsRes.map((rel) => ({
			relationshipId: rel.id,
			person: summaryMap.get(rel.parentId) ?? fallbackSummary(rel.parentId)
		}));

		const children: ProjectedPersonParentChild[] = childrenRes.map((rel) => ({
			relationshipId: rel.id,
			person: summaryMap.get(rel.childId) ?? fallbackSummary(rel.childId)
		}));

		const partnerships: ProjectedPersonPartnership[] = partnershipsRes.map((rel) => {
			const otherId = rel.personAId === personId ? rel.personBId : rel.personAId;
			return {
				relationshipId: rel.id,
				person: summaryMap.get(otherId) ?? fallbackSummary(otherId),
				status: rel.status,
				startDate: typeof rel.startDate === 'string' ? rel.startDate : '',
				endDate: typeof rel.endDate === 'string' ? rel.endDate : ''
			};
		});

		return {
			person: projectPersonDetail(personRes),
			parents,
			children,
			partnerships,
			canEdit,
			canUploadPhoto,
			activeFamilyId: locals.user.activeFamilyId
		};
	} catch (err) {
		if (err instanceof ApiError) {
			if (err.status === 401) {
				revokeToken(token);
				clearAuthCookie(cookies);
				redirect(303, '/login');
			}
			if (err.status === 404) {
				error(404, 'Person not found.');
			}
			if (err.status === 403) {
				error(403, 'You do not have permission to view this person.');
			}
		}
		error(500, 'Unable to load person details right now.');
	}
};
