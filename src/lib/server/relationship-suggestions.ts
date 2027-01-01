import {
	getPersonById,
	getPersonChildren,
	getPersonParents,
	getPersonPartnerships
} from '#lib/server/api.js';
import { projectPersonSummary } from '#lib/server/bff.js';
import { encodePersonId } from '#lib/server/person-id.js';
import {
	computeRelationshipSuggestions,
	fallbackPersonSummary,
	MAX_HOP2_LOOKUP_IDS,
	otherPartnerId
} from '#lib/server/relationship-suggestions-engine.js';
import type { ParentChildResponse, PartnershipResponse } from '#lib/types/api.js';
import type { ProjectedPersonSummary, RelationshipSuggestion } from '#lib/types/people.js';

export {
	computeRelationshipSuggestions,
	MAX_HOP2_LOOKUP_IDS,
	parentChildSuggestionKey,
	partnershipSuggestionKey
} from '#lib/server/relationship-suggestions-engine.js';

export async function loadRelationshipSuggestions(
	token: string,
	person: ProjectedPersonSummary,
	parents: readonly ParentChildResponse[],
	children: readonly ParentChildResponse[],
	partnerships: readonly PartnershipResponse[],
	existingSummaries: ReadonlyMap<number, ProjectedPersonSummary>,
	familyId?: number | null,
	prefetchedChildParents?: ReadonlyMap<number, readonly ParentChildResponse[]>
): Promise<RelationshipSuggestion[]> {
	const selfId = person.id;

	let budget = MAX_HOP2_LOOKUP_IDS;

	const childIdsToFetch: number[] = [];
	const seenChildren = new Set<number>();
	for (const rel of children) {
		if (rel.childId !== selfId && !seenChildren.has(rel.childId)) {
			seenChildren.add(rel.childId);
			if (prefetchedChildParents?.has(rel.childId)) {
				continue;
			}
			if (budget <= 0) break;
			childIdsToFetch.push(rel.childId);
			budget -= 1;
		}
	}

	const parentIdsToFetch: number[] = [];
	const seenParents = new Set<number>();
	for (const rel of parents) {
		if (budget <= 0) break;
		if (rel.parentId !== selfId && !seenParents.has(rel.parentId)) {
			seenParents.add(rel.parentId);
			parentIdsToFetch.push(rel.parentId);
			budget -= 1;
		}
	}

	const partnerIdsToFetch: number[] = [];
	const seenPartners = new Set<number>();
	for (const rel of partnerships) {
		if (budget <= 0) break;
		const partnerId = otherPartnerId(rel, selfId);
		if (partnerId !== null && partnerId !== selfId && !seenPartners.has(partnerId)) {
			seenPartners.add(partnerId);
			partnerIdsToFetch.push(partnerId);
			budget -= 1;
		}
	}

	const childParentsByChildId = new Map<number, ParentChildResponse[]>();
	if (prefetchedChildParents) {
		for (const [childId, rels] of prefetchedChildParents) {
			childParentsByChildId.set(childId, [...rels]);
		}
	}
	const parentPartnershipsByParentId = new Map<number, PartnershipResponse[]>();
	const partnerChildrenByPartnerId = new Map<number, ParentChildResponse[]>();

	if (
		childIdsToFetch.length === 0 &&
		parentIdsToFetch.length === 0 &&
		partnerIdsToFetch.length === 0 &&
		childParentsByChildId.size === 0
	) {
		return [];
	}

	await Promise.all([
		...childIdsToFetch.map(async (childId) => {
			try {
				const res = await getPersonParents(token, childId);
				childParentsByChildId.set(childId, res);
			} catch {
				// Leave absent so indirect rules do not false-positive on failed lookup
			}
		}),
		...parentIdsToFetch.map(async (parentId) => {
			try {
				const res = await getPersonPartnerships(token, parentId);
				parentPartnershipsByParentId.set(parentId, res);
			} catch {
				// Leave absent so indirect rules do not false-positive on failed lookup
			}
		}),
		...partnerIdsToFetch.map(async (partnerId) => {
			try {
				const res = await getPersonChildren(token, partnerId);
				partnerChildrenByPartnerId.set(partnerId, res);
			} catch {
				// Leave absent so indirect rules do not false-positive on failed lookup
			}
		})
	]);

	// For partner children not already linked to `self`, fetch their existing parents so Rule 3
	// never recommends adding a second spouse as a 3rd parent to a child who already has 2 parents.
	const partnerChildIdsToInspect: number[] = [];
	const seenPartnerChildren = new Set<number>();
	for (const partnerChildren of partnerChildrenByPartnerId.values()) {
		for (const rel of partnerChildren) {
			if (partnerChildIdsToInspect.length >= MAX_HOP2_LOOKUP_IDS) break;
			const childId = rel.childId;
			if (
				childId === selfId ||
				seenChildren.has(childId) ||
				childParentsByChildId.has(childId) ||
				seenPartnerChildren.has(childId)
			) {
				continue;
			}
			seenPartnerChildren.add(childId);
			partnerChildIdsToInspect.push(childId);
		}
	}

	if (partnerChildIdsToInspect.length > 0) {
		await Promise.all(
			partnerChildIdsToInspect.map(async (childId) => {
				try {
					const res = await getPersonParents(token, childId);
					childParentsByChildId.set(childId, res);
				} catch {
					// Leave absent on transient lookup failure
				}
			})
		);
	}

	const summaryMap = new Map<number, ProjectedPersonSummary>(existingSummaries);
	summaryMap.set(selfId, person);

	const preliminary = computeRelationshipSuggestions({
		person,
		parents,
		children,
		partnerships,
		childParentsByChildId,
		parentPartnershipsByParentId,
		partnerChildrenByPartnerId,
		summaryMap
	});

	if (preliminary.length === 0) {
		return [];
	}

	const missingIds = new Set<number>();
	for (const s of preliminary) {
		if (!summaryMap.has(s.sourcePerson.id)) missingIds.add(s.sourcePerson.id);
		if (!summaryMap.has(s.targetPerson.id)) missingIds.add(s.targetPerson.id);
	}

	if (missingIds.size > 0) {
		const idsToResolve = [...missingIds].slice(0, MAX_HOP2_LOOKUP_IDS);
		await Promise.all(
			idsToResolve.map(async (relId) => {
				try {
					const found = await getPersonById(token, relId);
					summaryMap.set(relId, projectPersonSummary(found, familyId));
				} catch {
					summaryMap.set(relId, {
						...fallbackPersonSummary(relId),
						urlId: encodePersonId(relId, familyId)
					});
				}
			})
		);
	}

	const withUrlId = (summary: ProjectedPersonSummary): ProjectedPersonSummary =>
		summary.urlId ? summary : { ...summary, urlId: encodePersonId(summary.id, familyId) };

	return preliminary.map((s) => ({
		...s,
		sourcePerson: withUrlId(summaryMap.get(s.sourcePerson.id) ?? s.sourcePerson),
		targetPerson: withUrlId(summaryMap.get(s.targetPerson.id) ?? s.targetPerson)
	}));
}
