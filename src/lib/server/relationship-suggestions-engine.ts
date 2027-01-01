import type {
	ParentChildResponse,
	PartnershipResponse,
	PartnershipStatus
} from '#lib/types/api.js';
import type {
	ProjectedPersonSummary,
	RelationshipSuggestion,
	RelationshipSuggestionKind,
	RelationshipSuggestionReasonKind,
	RelationshipSuggestionScope
} from '#lib/types/people.js';

export const MAX_HOP2_LOOKUP_IDS = 100;

export interface RelationshipSuggestionComputeInput {
	person: ProjectedPersonSummary;
	parents: readonly ParentChildResponse[];
	children: readonly ParentChildResponse[];
	partnerships: readonly PartnershipResponse[];
	childParentsByChildId: ReadonlyMap<number, readonly ParentChildResponse[]>;
	parentPartnershipsByParentId: ReadonlyMap<number, readonly PartnershipResponse[]>;
	partnerChildrenByPartnerId: ReadonlyMap<number, readonly ParentChildResponse[]>;
	summaryMap: ReadonlyMap<number, ProjectedPersonSummary>;
}

export function fallbackPersonSummary(id: number): ProjectedPersonSummary {
	return {
		id,
		fullName: `#${id}`,
		dateOfBirth: null,
		sex: null,
		alias: null
	};
}

export function parentChildSuggestionKey(parentId: number, childId: number): string {
	return `parent-child:${parentId}:${childId}`;
}

export function partnershipSuggestionKey(personAId: number, personBId: number): string {
	const [first, second] = personAId < personBId ? [personAId, personBId] : [personBId, personAId];
	return `partnership:${first}:${second}`;
}

export function otherPartnerId(rel: PartnershipResponse, selfId: number): number | null {
	if (rel.personAId === selfId) return rel.personBId;
	if (rel.personBId === selfId) return rel.personAId;
	return null;
}

interface PendingSuggestion {
	id: string;
	kind: RelationshipSuggestionKind;
	scope: RelationshipSuggestionScope;
	sourcePersonId: number;
	targetPersonId: number;
	suggestedStatus?: PartnershipStatus;
	reasonKind: RelationshipSuggestionReasonKind;
	reasonContextNames: string[];
	reasonPartnerStatus?: PartnershipStatus;
}

export function computeRelationshipSuggestions(
	input: RelationshipSuggestionComputeInput
): RelationshipSuggestion[] {
	const {
		person,
		parents,
		children,
		partnerships,
		childParentsByChildId,
		parentPartnershipsByParentId,
		partnerChildrenByPartnerId,
		summaryMap
	} = input;

	const selfId = person.id;

	const resolvePerson = (id: number): ProjectedPersonSummary => {
		if (id === selfId) return person;
		return summaryMap.get(id) ?? fallbackPersonSummary(id);
	};

	const knownParentChild = new Set<string>();
	const knownPartnerships = new Set<string>();
	const knownParentsByChildId = new Map<number, Set<number>>();

	const recordKnownParentChild = (parentId: number, childId: number): void => {
		knownParentChild.add(parentChildSuggestionKey(parentId, childId));
		let set = knownParentsByChildId.get(childId);
		if (!set) {
			set = new Set<number>();
			knownParentsByChildId.set(childId, set);
		}
		set.add(parentId);
	};

	const directParentIds = new Set<number>();
	for (const rel of parents) {
		directParentIds.add(rel.parentId);
		recordKnownParentChild(rel.parentId, selfId);
	}

	const directChildIds = new Set<number>();
	for (const rel of children) {
		directChildIds.add(rel.childId);
		recordKnownParentChild(selfId, rel.childId);
	}

	const directPartnerIds = new Set<number>();
	const directPartnerStatusById = new Map<number, PartnershipStatus>();
	for (const rel of partnerships) {
		const partnerId = otherPartnerId(rel, selfId);
		if (partnerId === null || partnerId === selfId) continue;
		directPartnerIds.add(partnerId);
		directPartnerStatusById.set(partnerId, rel.status);
		knownPartnerships.add(partnershipSuggestionKey(selfId, partnerId));
	}

	for (const [childId, childParents] of childParentsByChildId) {
		for (const rel of childParents) {
			recordKnownParentChild(rel.parentId, childId);
		}
	}
	for (const [parentId, parentPartnerships] of parentPartnershipsByParentId) {
		for (const rel of parentPartnerships) {
			const otherId = otherPartnerId(rel, parentId);
			if (otherId !== null && otherId !== parentId) {
				knownPartnerships.add(partnershipSuggestionKey(parentId, otherId));
			}
		}
	}
	for (const [partnerId, partnerChildren] of partnerChildrenByPartnerId) {
		for (const rel of partnerChildren) {
			recordKnownParentChild(partnerId, rel.childId);
		}
	}

	const pendingById = new Map<string, PendingSuggestion>();

	const upsertSuggestion = (
		candidate: Omit<PendingSuggestion, 'reasonContextNames'> & {
			contextName: string;
		}
	): void => {
		const existing = pendingById.get(candidate.id);
		if (existing) {
			if (!existing.reasonContextNames.includes(candidate.contextName)) {
				existing.reasonContextNames.push(candidate.contextName);
			}
			if (existing.scope === 'INDIRECT' && candidate.scope === 'DIRECT') {
				existing.scope = 'DIRECT';
				existing.kind = candidate.kind;
				existing.reasonKind = candidate.reasonKind;
				existing.reasonPartnerStatus = candidate.reasonPartnerStatus;
			}
			return;
		}
		pendingById.set(candidate.id, {
			id: candidate.id,
			kind: candidate.kind,
			scope: candidate.scope,
			sourcePersonId: candidate.sourcePersonId,
			targetPersonId: candidate.targetPersonId,
			suggestedStatus: candidate.suggestedStatus,
			reasonKind: candidate.reasonKind,
			reasonContextNames: [candidate.contextName],
			reasonPartnerStatus: candidate.reasonPartnerStatus
		});
	};

	const canSuggestParentChild = (parentId: number, childId: number): boolean => {
		if (parentId === childId) return false;
		if ((knownParentsByChildId.get(childId)?.size ?? 0) >= 2) return false;
		if (knownParentChild.has(parentChildSuggestionKey(parentId, childId))) return false;
		if (knownParentChild.has(parentChildSuggestionKey(childId, parentId))) return false;
		if (knownPartnerships.has(partnershipSuggestionKey(parentId, childId))) return false;
		return true;
	};

	const canSuggestPartnership = (personAId: number, personBId: number): boolean => {
		if (personAId === personBId) return false;
		if (knownPartnerships.has(partnershipSuggestionKey(personAId, personBId))) return false;
		if (knownParentChild.has(parentChildSuggestionKey(personAId, personBId))) return false;
		if (knownParentChild.has(parentChildSuggestionKey(personBId, personAId))) return false;
		return true;
	};

	// Rule 1 (Direct): Co-parent of P's child is not listed as P's partner
	for (const childRel of children) {
		const childId = childRel.childId;
		const childParents = childParentsByChildId.get(childId) ?? [];
		const childName = resolvePerson(childId).fullName;

		for (const cp of childParents) {
			const coParentId = cp.parentId;
			if (coParentId === selfId) continue;
			if (!canSuggestPartnership(selfId, coParentId)) continue;

			upsertSuggestion({
				id: partnershipSuggestionKey(selfId, coParentId),
				kind: 'ADD_PARTNERSHIP',
				scope: 'DIRECT',
				sourcePersonId: selfId,
				targetPersonId: coParentId,
				suggestedStatus: 'SPOUSE',
				reasonKind: 'CO_PARENT',
				contextName: childName
			});
		}
	}

	// Rule 2 (Direct): Partner of P's parent is not listed as P's parent
	for (const parentRel of parents) {
		const parentId = parentRel.parentId;
		const parentPartnerships = parentPartnershipsByParentId.get(parentId) ?? [];
		const parentName = resolvePerson(parentId).fullName;

		for (const pr of parentPartnerships) {
			const partnerId = otherPartnerId(pr, parentId);
			if (partnerId === null || partnerId === selfId) continue;
			if (!canSuggestParentChild(partnerId, selfId)) continue;

			upsertSuggestion({
				id: parentChildSuggestionKey(partnerId, selfId),
				kind: 'ADD_PARENT',
				scope: 'DIRECT',
				sourcePersonId: partnerId,
				targetPersonId: selfId,
				reasonKind: 'PARENT_PARTNER',
				contextName: parentName,
				reasonPartnerStatus: pr.status
			});
		}
	}

	// Rule 3 (Direct): Child of P's partner is not listed as P's child
	for (const partnerId of directPartnerIds) {
		const partnerChildren = partnerChildrenByPartnerId.get(partnerId) ?? [];
		const partnerName = resolvePerson(partnerId).fullName;
		const partnerStatus = directPartnerStatusById.get(partnerId);

		for (const childRel of partnerChildren) {
			const childId = childRel.childId;
			if (childId === selfId) continue;
			if (!childParentsByChildId.has(childId)) continue;
			if (!canSuggestParentChild(selfId, childId)) continue;

			upsertSuggestion({
				id: parentChildSuggestionKey(selfId, childId),
				kind: 'ADD_CHILD',
				scope: 'DIRECT',
				sourcePersonId: selfId,
				targetPersonId: childId,
				reasonKind: 'PARTNER_CHILD',
				contextName: partnerName,
				reasonPartnerStatus: partnerStatus
			});
		}
	}

	// Rule 4 (Indirect): P's parents are not linked as partners with each other
	const parentIdList = [...directParentIds];
	for (let i = 0; i < parentIdList.length; i += 1) {
		for (let j = i + 1; j < parentIdList.length; j += 1) {
			const parentAId = parentIdList[i];
			const parentBId = parentIdList[j];
			if (
				!parentPartnershipsByParentId.has(parentAId) &&
				!parentPartnershipsByParentId.has(parentBId)
			) {
				continue;
			}
			if (!canSuggestPartnership(parentAId, parentBId)) continue;

			upsertSuggestion({
				id: partnershipSuggestionKey(parentAId, parentBId),
				kind: 'ADD_PARTNERSHIP',
				scope: 'INDIRECT',
				sourcePersonId: parentAId,
				targetPersonId: parentBId,
				suggestedStatus: 'SPOUSE',
				reasonKind: 'PARENTS_UNLINKED',
				contextName: person.fullName
			});
		}
	}

	// Rule 5 (Indirect): P's child is missing P's partner as a parent
	for (const partnerId of directPartnerIds) {
		const partnerStatus = directPartnerStatusById.get(partnerId);
		for (const childId of directChildIds) {
			if (!childParentsByChildId.has(childId)) {
				continue;
			}
			if (!canSuggestParentChild(partnerId, childId)) continue;

			upsertSuggestion({
				id: parentChildSuggestionKey(partnerId, childId),
				kind: 'ADD_PARENT',
				scope: 'INDIRECT',
				sourcePersonId: partnerId,
				targetPersonId: childId,
				reasonKind: 'CHILD_MISSING_PARTNER_PARENT',
				contextName: person.fullName,
				reasonPartnerStatus: partnerStatus
			});
		}
	}

	const suggestions: RelationshipSuggestion[] = [];
	for (const item of pendingById.values()) {
		suggestions.push({
			id: item.id,
			kind: item.kind,
			scope: item.scope,
			sourcePerson: resolvePerson(item.sourcePersonId),
			targetPerson: resolvePerson(item.targetPersonId),
			...(item.suggestedStatus ? { suggestedStatus: item.suggestedStatus } : {}),
			reasonKind: item.reasonKind,
			reasonContextNames: item.reasonContextNames,
			...(item.reasonPartnerStatus ? { reasonPartnerStatus: item.reasonPartnerStatus } : {})
		});
	}

	suggestions.sort((a, b) => {
		if (a.scope !== b.scope) {
			return a.scope === 'DIRECT' ? -1 : 1;
		}
		return 0;
	});

	return suggestions;
}
