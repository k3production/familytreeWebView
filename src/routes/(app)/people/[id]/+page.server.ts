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
	hasRelationshipWriteAccess,
	revokeToken
} from '#lib/server/auth.js';
import { projectPersonSummary } from '#lib/server/bff.js';
import { decodePersonId, encodePersonId } from '#lib/server/person-id.js';
import { loadRelationshipSuggestions } from '#lib/server/relationship-suggestions.js';
import type { ParentChildResponse, PersonResponse } from '#lib/types/api.js';
import type {
	ProjectedPersonDetail,
	ProjectedPersonParentChild,
	ProjectedPersonPartnership,
	ProjectedPersonSibling,
	ProjectedPersonSummary,
	RelationshipSuggestion,
	SiblingType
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

function fallbackSummary(id: number, familyId: number | null): ProjectedPersonSummary {
	return {
		id,
		urlId: encodePersonId(id, familyId),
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
	siblings: ProjectedPersonSibling[];
	suggestions: RelationshipSuggestion[];
	canEdit: boolean;
	canUploadPhoto: boolean;
	canEditRelationships: boolean;
	activeFamilyId: number | null;
}> => {
	if (!locals.user || !locals.token) {
		redirect(303, '/login');
	}

	const activeFamilyId = locals.user.activeFamilyId;
	const personId = decodePersonId(params.id, activeFamilyId);
	if (personId === null) {
		error(404, 'Person not found.');
	}

	let canEdit = hasPersonWriteAccess(locals.user);
	let canUploadPhoto = hasPhotoWriteAccess(locals.user);
	let canEditRelationships = hasRelationshipWriteAccess(locals.user);

	if (!canEdit || !canUploadPhoto || !canEditRelationships) {
		try {
			const currentUser = await getCurrentUser(locals.token);
			canEdit = canEdit || hasPersonWriteAccess(locals.user, currentUser.controllerAccess);
			canUploadPhoto =
				canUploadPhoto || hasPhotoWriteAccess(locals.user, currentUser.controllerAccess);
			canEditRelationships =
				canEditRelationships ||
				hasRelationshipWriteAccess(locals.user, currentUser.controllerAccess);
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
		const partnerIdSet = new Set<number>();
		for (const p of parentsRes) relatedIds.add(p.parentId);
		for (const c of childrenRes) relatedIds.add(c.childId);
		for (const pr of partnershipsRes) {
			const otherId = pr.personAId === personId ? pr.personBId : pr.personAId;
			relatedIds.add(otherId);
			partnerIdSet.add(otherId);
		}

		const uniqueParentIds = [...new Set(parentsRes.map((p) => p.parentId))];
		const uniqueChildIds = [...new Set(childrenRes.map((c) => c.childId))];

		const summaryMap = new Map<number, ProjectedPersonSummary>();
		const parentChildrenByParentId = new Map<number, number[]>();
		const childParentsByChildId = new Map<number, ParentChildResponse[]>();

		await Promise.all([
			...[...relatedIds].map(async (relPersonId) => {
				try {
					const related = await getPersonById(token, relPersonId);
					summaryMap.set(relPersonId, projectPersonSummary(related, activeFamilyId));
				} catch {
					summaryMap.set(relPersonId, fallbackSummary(relPersonId, activeFamilyId));
				}
			}),
			...uniqueParentIds.map(async (parentId) => {
				try {
					const parentChildren = await getPersonChildren(token, parentId);
					parentChildrenByParentId.set(
						parentId,
						parentChildren.map((rel) => rel.childId)
					);
				} catch {
					parentChildrenByParentId.set(parentId, []);
				}
			}),
			...uniqueChildIds.map(async (childId) => {
				try {
					const childParents = await getPersonParents(token, childId);
					childParentsByChildId.set(childId, childParents);
				} catch {
					// Leave absent so suggestion rules fail closed on transient errors
				}
			})
		]);

		const siblingSharedParents = new Map<number, Set<number>>();
		for (const parentId of uniqueParentIds) {
			const childIds = parentChildrenByParentId.get(parentId) ?? [];
			for (const childId of childIds) {
				if (childId === personId) continue;
				let shared = siblingSharedParents.get(childId);
				if (!shared) {
					shared = new Set<number>();
					siblingSharedParents.set(childId, shared);
				}
				shared.add(parentId);
			}
		}

		const halfSiblingIds: number[] = [];
		for (const [siblingId, sharedParents] of siblingSharedParents) {
			if (uniqueParentIds.length > 1 && sharedParents.size < uniqueParentIds.length) {
				halfSiblingIds.push(siblingId);
			}
		}

		const halfSiblingParentsBySiblingId = new Map<number, ParentChildResponse[]>();
		if (halfSiblingIds.length > 0) {
			await Promise.all(
				halfSiblingIds.map(async (siblingId) => {
					try {
						const siblingParents = await getPersonParents(token, siblingId);
						halfSiblingParentsBySiblingId.set(siblingId, siblingParents);
					} catch {
						halfSiblingParentsBySiblingId.set(siblingId, []);
					}
				})
			);
		}

		const missingSummaryIds = new Set<number>();
		for (const siblingId of siblingSharedParents.keys()) {
			if (!summaryMap.has(siblingId)) missingSummaryIds.add(siblingId);
		}
		for (const childParents of childParentsByChildId.values()) {
			for (const rel of childParents) {
				if (rel.parentId !== personId && !summaryMap.has(rel.parentId)) {
					missingSummaryIds.add(rel.parentId);
				}
			}
		}
		for (const siblingParents of halfSiblingParentsBySiblingId.values()) {
			for (const rel of siblingParents) {
				if (!summaryMap.has(rel.parentId)) {
					missingSummaryIds.add(rel.parentId);
				}
			}
		}

		if (missingSummaryIds.size > 0) {
			await Promise.all(
				[...missingSummaryIds].map(async (missingId) => {
					try {
						const found = await getPersonById(token, missingId);
						summaryMap.set(missingId, projectPersonSummary(found, activeFamilyId));
					} catch {
						summaryMap.set(missingId, fallbackSummary(missingId, activeFamilyId));
					}
				})
			);
		}

		const siblings: ProjectedPersonSibling[] = [...siblingSharedParents.entries()]
			.map(([siblingId, sharedParents]) => {
				const sharedParentIds = [...sharedParents];
				const isHalfSibling =
					uniqueParentIds.length > 1 && sharedParentIds.length < uniqueParentIds.length;
				const sharedParent =
					isHalfSibling && sharedParentIds.length === 1
						? (summaryMap.get(sharedParentIds[0]) ??
							fallbackSummary(sharedParentIds[0], activeFamilyId))
						: null;

				let siblingType: SiblingType = 'FULL';
				if (isHalfSibling) {
					if (sharedParent?.sex === 'M') {
						siblingType = 'PATERNAL_HALF';
					} else if (sharedParent?.sex === 'F') {
						siblingType = 'MATERNAL_HALF';
					} else {
						siblingType = 'HALF';
					}
				}

				let otherParent: ProjectedPersonSummary | null = null;
				if (isHalfSibling) {
					const siblingParents = halfSiblingParentsBySiblingId.get(siblingId) ?? [];
					const otherParentRel = siblingParents.find(
						(rel) => !sharedParents.has(rel.parentId) && rel.parentId !== siblingId
					);
					if (otherParentRel) {
						otherParent =
							summaryMap.get(otherParentRel.parentId) ??
							fallbackSummary(otherParentRel.parentId, activeFamilyId);
					}
				}

				return {
					person: summaryMap.get(siblingId) ?? fallbackSummary(siblingId, activeFamilyId),
					sharedParentIds,
					isHalfSibling,
					siblingType,
					sharedParent,
					otherParent
				};
			})
			.sort((a, b) => {
				const byName = a.person.fullName.localeCompare(b.person.fullName);
				return byName !== 0 ? byName : a.person.id - b.person.id;
			});

		const parents: ProjectedPersonParentChild[] = parentsRes.map((rel) => ({
			relationshipId: rel.id,
			person: summaryMap.get(rel.parentId) ?? fallbackSummary(rel.parentId, activeFamilyId)
		}));

		const children: ProjectedPersonParentChild[] = childrenRes.map((rel) => {
			const childParents = childParentsByChildId.get(rel.childId) ?? [];
			const coParentIds = childParents
				.map((p) => p.parentId)
				.filter((id) => id !== personId && id !== rel.childId);
			const coParentId = coParentIds.find((id) => partnerIdSet.has(id)) ?? coParentIds[0] ?? null;

			return {
				relationshipId: rel.id,
				person: summaryMap.get(rel.childId) ?? fallbackSummary(rel.childId, activeFamilyId),
				otherParent:
					coParentId !== null
						? (summaryMap.get(coParentId) ?? fallbackSummary(coParentId, activeFamilyId))
						: null
			};
		});

		const partnerships: ProjectedPersonPartnership[] = partnershipsRes.map((rel) => {
			const otherId = rel.personAId === personId ? rel.personBId : rel.personAId;
			return {
				relationshipId: rel.id,
				person: summaryMap.get(otherId) ?? fallbackSummary(otherId, activeFamilyId),
				status: rel.status,
				startDate: typeof rel.startDate === 'string' ? rel.startDate : '',
				endDate: typeof rel.endDate === 'string' ? rel.endDate : ''
			};
		});

		const suggestions =
			canEditRelationships && activeFamilyId !== null
				? await loadRelationshipSuggestions(
						token,
						projectPersonSummary(personRes, activeFamilyId),
						parentsRes,
						childrenRes,
						partnershipsRes,
						summaryMap,
						activeFamilyId,
						childParentsByChildId
					).catch(() => [])
				: [];

		return {
			person: projectPersonDetail(personRes),
			parents,
			children,
			partnerships,
			siblings,
			suggestions,
			canEdit,
			canUploadPhoto,
			canEditRelationships,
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
