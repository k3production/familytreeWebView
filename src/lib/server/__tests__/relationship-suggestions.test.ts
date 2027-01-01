import { describe, expect, it } from 'vitest';
import {
	computeRelationshipSuggestions,
	parentChildSuggestionKey,
	partnershipSuggestionKey
} from '#lib/server/relationship-suggestions-engine.js';
import type { ParentChildResponse, PartnershipResponse } from '#lib/types/api.js';
import type { ProjectedPersonSummary } from '#lib/types/people.js';

function makePerson(id: number, fullName: string, sex: 'M' | 'F' = 'M'): ProjectedPersonSummary {
	return {
		id,
		fullName,
		dateOfBirth: null,
		sex,
		alias: null
	};
}

describe('computeRelationshipSuggestions', () => {
	const father = makePerson(1, 'Father Diaz', 'M');
	const mother = makePerson(2, 'Mother Diaz', 'F');
	const diaz = makePerson(3, 'Diaz', 'M');
	const wife = makePerson(4, 'Wife Diaz', 'F');
	const child1 = makePerson(5, 'Child One', 'M');
	const child2 = makePerson(6, 'Child Two', 'F');

	const summaryMap = new Map<number, ProjectedPersonSummary>([
		[father.id, father],
		[mother.id, mother],
		[diaz.id, diaz],
		[wife.id, wife],
		[child1.id, child1],
		[child2.id, child2]
	]);

	it('Rule 1 (Direct): suggests partnership with co-parent when viewing a parent, aggregating multiple children', () => {
		const children: ParentChildResponse[] = [
			{ id: 10, parentId: father.id, childId: diaz.id },
			{ id: 11, parentId: father.id, childId: child1.id }
		];
		const childParentsByChildId = new Map<number, ParentChildResponse[]>([
			[
				diaz.id,
				[
					{ id: 10, parentId: father.id, childId: diaz.id },
					{ id: 12, parentId: mother.id, childId: diaz.id }
				]
			],
			[
				child1.id,
				[
					{ id: 11, parentId: father.id, childId: child1.id },
					{ id: 13, parentId: mother.id, childId: child1.id }
				]
			]
		]);

		const suggestions = computeRelationshipSuggestions({
			person: father,
			parents: [],
			children,
			partnerships: [],
			childParentsByChildId,
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map(),
			summaryMap
		});

		expect(suggestions).toHaveLength(1);
		expect(suggestions[0]).toMatchObject({
			id: partnershipSuggestionKey(father.id, mother.id),
			kind: 'ADD_PARTNERSHIP',
			scope: 'DIRECT',
			sourcePerson: father,
			targetPerson: mother,
			suggestedStatus: 'SPOUSE',
			reasonKind: 'CO_PARENT',
			reasonContextNames: ['Diaz', 'Child One']
		});
	});

	it('Rule 1 (Direct): does not suggest partnership if co-parent is already a partner', () => {
		const suggestions = computeRelationshipSuggestions({
			person: father,
			parents: [],
			children: [{ id: 10, parentId: father.id, childId: diaz.id }],
			partnerships: [{ id: 50, personAId: father.id, personBId: mother.id, status: 'SPOUSE' }],
			childParentsByChildId: new Map([
				[
					diaz.id,
					[
						{ id: 10, parentId: father.id, childId: diaz.id },
						{ id: 12, parentId: mother.id, childId: diaz.id }
					]
				]
			]),
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map(),
			summaryMap
		});

		expect(suggestions).toEqual([]);
	});

	it('Rule 2 (Direct): suggests existing parent partner (SPOUSE or EX_SPOUSE) as missing parent', () => {
		const suggestions = computeRelationshipSuggestions({
			person: child1,
			parents: [{ id: 20, parentId: diaz.id, childId: child1.id }],
			children: [],
			partnerships: [],
			childParentsByChildId: new Map(),
			parentPartnershipsByParentId: new Map<number, PartnershipResponse[]>([
				[diaz.id, [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'EX_SPOUSE' }]]
			]),
			partnerChildrenByPartnerId: new Map(),
			summaryMap
		});

		expect(suggestions).toHaveLength(1);
		expect(suggestions[0]).toMatchObject({
			id: parentChildSuggestionKey(wife.id, child1.id),
			kind: 'ADD_PARENT',
			scope: 'DIRECT',
			sourcePerson: wife,
			targetPerson: child1,
			reasonKind: 'PARENT_PARTNER',
			reasonContextNames: ['Diaz'],
			reasonPartnerStatus: 'EX_SPOUSE'
		});
	});

	it('Rule 3 (Direct): suggests partner children as missing children when viewing partner', () => {
		const suggestions = computeRelationshipSuggestions({
			person: wife,
			parents: [],
			children: [],
			partnerships: [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }],
			childParentsByChildId: new Map([
				[child1.id, [{ id: 20, parentId: diaz.id, childId: child1.id }]],
				[child2.id, [{ id: 21, parentId: diaz.id, childId: child2.id }]]
			]),
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map([
				[
					diaz.id,
					[
						{ id: 20, parentId: diaz.id, childId: child1.id },
						{ id: 21, parentId: diaz.id, childId: child2.id }
					]
				]
			]),
			summaryMap
		});

		expect(suggestions).toHaveLength(2);
		expect(suggestions[0]).toMatchObject({
			id: parentChildSuggestionKey(wife.id, child1.id),
			kind: 'ADD_CHILD',
			scope: 'DIRECT',
			sourcePerson: wife,
			targetPerson: child1,
			reasonKind: 'PARTNER_CHILD',
			reasonContextNames: ['Diaz'],
			reasonPartnerStatus: 'SPOUSE'
		});
		expect(suggestions[1]).toMatchObject({
			id: parentChildSuggestionKey(wife.id, child2.id),
			kind: 'ADD_CHILD',
			scope: 'DIRECT',
			sourcePerson: wife,
			targetPerson: child2,
			reasonKind: 'PARTNER_CHILD',
			reasonContextNames: ['Diaz']
		});
	});

	it('Rules 4 & 5 (Indirect): detects unlinked parents and child missing partner as parent when viewing Diaz', () => {
		const suggestions = computeRelationshipSuggestions({
			person: diaz,
			parents: [
				{ id: 10, parentId: father.id, childId: diaz.id },
				{ id: 12, parentId: mother.id, childId: diaz.id }
			],
			children: [{ id: 20, parentId: diaz.id, childId: child1.id }],
			partnerships: [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }],
			childParentsByChildId: new Map([
				[child1.id, [{ id: 20, parentId: diaz.id, childId: child1.id }]]
			]),
			parentPartnershipsByParentId: new Map([
				[father.id, []],
				[mother.id, []]
			]),
			partnerChildrenByPartnerId: new Map([[wife.id, []]]),
			summaryMap
		});

		expect(suggestions).toHaveLength(2);
		expect(suggestions).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: partnershipSuggestionKey(father.id, mother.id),
					kind: 'ADD_PARTNERSHIP',
					scope: 'INDIRECT',
					sourcePerson: father,
					targetPerson: mother,
					reasonKind: 'PARENTS_UNLINKED',
					reasonContextNames: ['Diaz']
				}),
				expect.objectContaining({
					id: parentChildSuggestionKey(wife.id, child1.id),
					kind: 'ADD_PARENT',
					scope: 'INDIRECT',
					sourcePerson: wife,
					targetPerson: child1,
					reasonKind: 'CHILD_MISSING_PARTNER_PARENT',
					reasonContextNames: ['Diaz']
				})
			])
		);
	});

	it('prevents invalid conflicts (self-link, inverted parent-child, or partner as parent)', () => {
		// Suppose wife is already a child of child1 (corrupted/inverted graph) -> should not suggest wife as parent of child1
		const suggestions = computeRelationshipSuggestions({
			person: child1,
			parents: [{ id: 20, parentId: diaz.id, childId: child1.id }],
			children: [{ id: 99, parentId: child1.id, childId: wife.id }],
			partnerships: [],
			childParentsByChildId: new Map(),
			parentPartnershipsByParentId: new Map([
				[diaz.id, [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }]]
			]),
			partnerChildrenByPartnerId: new Map(),
			summaryMap
		});

		expect(suggestions).toEqual([]);
	});

	it('orders DIRECT suggestions before INDIRECT suggestions', () => {
		const otherParent = makePerson(7, 'Other Parent', 'F');
		const extendedMap = new Map(summaryMap);
		extendedMap.set(otherParent.id, otherParent);

		const suggestions = computeRelationshipSuggestions({
			person: diaz,
			parents: [
				{ id: 10, parentId: father.id, childId: diaz.id },
				{ id: 12, parentId: mother.id, childId: diaz.id }
			],
			children: [{ id: 20, parentId: diaz.id, childId: child1.id }],
			partnerships: [],
			childParentsByChildId: new Map([
				[
					child1.id,
					[
						{ id: 20, parentId: diaz.id, childId: child1.id },
						{ id: 22, parentId: otherParent.id, childId: child1.id }
					]
				]
			]),
			parentPartnershipsByParentId: new Map([
				[father.id, []],
				[mother.id, []]
			]),
			partnerChildrenByPartnerId: new Map(),
			summaryMap: extendedMap
		});

		expect(suggestions).toHaveLength(2);
		expect(suggestions[0].scope).toBe('DIRECT');
		expect(suggestions[1].scope).toBe('INDIRECT');
	});

	it('does not suggest a second spouse as a 3rd parent for children who already have 2 parents (Rules 2, 3, and 5)', () => {
		const wife2 = makePerson(8, 'Wife Two', 'F');
		const extendedMap = new Map(summaryMap);
		extendedMap.set(wife2.id, wife2);

		// Child1 belongs to Diaz + Wife1; Child2 belongs to Diaz + Wife2
		const childParentsByChildId = new Map<number, ParentChildResponse[]>([
			[
				child1.id,
				[
					{ id: 20, parentId: diaz.id, childId: child1.id },
					{ id: 21, parentId: wife.id, childId: child1.id }
				]
			],
			[
				child2.id,
				[
					{ id: 22, parentId: diaz.id, childId: child2.id },
					{ id: 23, parentId: wife2.id, childId: child2.id }
				]
			]
		]);

		// 1) Viewing Husband (Rule 5): neither wife should be suggested for the other wife's child
		const husbandSuggestions = computeRelationshipSuggestions({
			person: diaz,
			parents: [],
			children: [
				{ id: 20, parentId: diaz.id, childId: child1.id },
				{ id: 22, parentId: diaz.id, childId: child2.id }
			],
			partnerships: [
				{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' },
				{ id: 61, personAId: diaz.id, personBId: wife2.id, status: 'SPOUSE' }
			],
			childParentsByChildId,
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map([
				[wife.id, [{ id: 21, parentId: wife.id, childId: child1.id }]],
				[wife2.id, [{ id: 23, parentId: wife2.id, childId: child2.id }]]
			]),
			summaryMap: extendedMap
		});
		expect(husbandSuggestions).toEqual([]);

		// 2) Viewing Wife2 (Rule 3): Child1 (already Diaz + Wife1) must NOT be suggested as Wife2's child
		const wife2Suggestions = computeRelationshipSuggestions({
			person: wife2,
			parents: [],
			children: [{ id: 23, parentId: wife2.id, childId: child2.id }],
			partnerships: [{ id: 61, personAId: diaz.id, personBId: wife2.id, status: 'SPOUSE' }],
			childParentsByChildId,
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map([
				[
					diaz.id,
					[
						{ id: 20, parentId: diaz.id, childId: child1.id },
						{ id: 22, parentId: diaz.id, childId: child2.id }
					]
				]
			]),
			summaryMap: extendedMap
		});
		expect(wife2Suggestions).toEqual([]);

		// 3) Viewing Child1 (Rule 2): Wife2 must NOT be suggested as a 3rd parent of Child1
		const child1Suggestions = computeRelationshipSuggestions({
			person: child1,
			parents: [
				{ id: 20, parentId: diaz.id, childId: child1.id },
				{ id: 21, parentId: wife.id, childId: child1.id }
			],
			children: [],
			partnerships: [],
			childParentsByChildId: new Map(),
			parentPartnershipsByParentId: new Map<number, PartnershipResponse[]>([
				[
					diaz.id,
					[
						{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' },
						{ id: 61, personAId: diaz.id, personBId: wife2.id, status: 'SPOUSE' }
					]
				],
				[wife.id, [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }]]
			]),
			partnerChildrenByPartnerId: new Map(),
			summaryMap: extendedMap
		});
		expect(child1Suggestions).toEqual([]);
	});

	it('fails closed in Rules 3 and 5 when a child parent lookup is missing', () => {
		// Rule 5 (viewing Husband): child1 is NOT in childParentsByChildId -> must not guess
		const husbandSuggestions = computeRelationshipSuggestions({
			person: diaz,
			parents: [],
			children: [{ id: 20, parentId: diaz.id, childId: child1.id }],
			partnerships: [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }],
			childParentsByChildId: new Map(),
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map([[wife.id, []]]),
			summaryMap
		});
		expect(husbandSuggestions).toEqual([]);

		// Rule 3 (viewing Wife): child1 is NOT in childParentsByChildId -> must not guess
		const wifeSuggestions = computeRelationshipSuggestions({
			person: wife,
			parents: [],
			children: [],
			partnerships: [{ id: 60, personAId: diaz.id, personBId: wife.id, status: 'SPOUSE' }],
			childParentsByChildId: new Map(),
			parentPartnershipsByParentId: new Map(),
			partnerChildrenByPartnerId: new Map([
				[diaz.id, [{ id: 20, parentId: diaz.id, childId: child1.id }]]
			]),
			summaryMap
		});
		expect(wifeSuggestions).toEqual([]);
	});
});
