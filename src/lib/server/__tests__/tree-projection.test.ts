import { describe, expect, it } from 'vitest';
import type { FamilyTreeResponse } from '#lib/types/api.js';
import { PERSON_TOKEN_PATTERN } from '../person-id.js';
import {
	DEFAULT_TREE_DOWN_DEPTH,
	DEFAULT_TREE_UP_DEPTH,
	extractYear,
	MAX_TREE_DEPTH,
	MIN_TREE_DEPTH,
	parseBirthDate,
	parseTreeDepthParam,
	projectFamilyTree
} from '../tree-projection.js';

describe('parseTreeDepthParam', () => {
	it('returns default for null, empty, or invalid inputs', () => {
		expect(parseTreeDepthParam(null, DEFAULT_TREE_UP_DEPTH)).toBe(5);
		expect(parseTreeDepthParam('', DEFAULT_TREE_DOWN_DEPTH)).toBe(5);
		expect(parseTreeDepthParam('abc', 5)).toBe(5);
		expect(parseTreeDepthParam('-3', 5)).toBe(5);
		expect(parseTreeDepthParam('2.5', 5)).toBe(5);
	});

	it('clamps values to [MIN_TREE_DEPTH, MAX_TREE_DEPTH]', () => {
		expect(parseTreeDepthParam('0', 5)).toBe(MIN_TREE_DEPTH);
		expect(parseTreeDepthParam('1', 5)).toBe(1);
		expect(parseTreeDepthParam('12', 5)).toBe(12);
		expect(parseTreeDepthParam('20', 5)).toBe(MAX_TREE_DEPTH);
		expect(parseTreeDepthParam('999999', 5)).toBe(MAX_TREE_DEPTH);
	});
});

describe('extractYear', () => {
	it('extracts a 4-digit year from ISO or flexible date strings', () => {
		expect(extractYear('1978-03-15')).toBe('1978');
		expect(extractYear('1978-03')).toBe('1978');
		expect(extractYear('1978')).toBe('1978');
		expect(extractYear('1990~')).toBe('1990~');
		expect(extractYear('abt 1920')).toBe('1920');
		expect(extractYear(null)).toBeNull();
		expect(extractYear('')).toBeNull();
	});
});

describe('parseBirthDate', () => {
	it('parses full, partial, and flexible birth dates and returns null when absent', () => {
		expect(parseBirthDate('1978-03-15')).toEqual({ year: 1978, month: 3, day: 15 });
		expect(parseBirthDate('1978-03')).toEqual({ year: 1978, month: 3, day: null });
		expect(parseBirthDate('1978')).toEqual({ year: 1978, month: null, day: null });
		expect(parseBirthDate('abt 1920')).toEqual({ year: 1920, month: null, day: null });
		expect(parseBirthDate(null)).toBeNull();
		expect(parseBirthDate('   ')).toBeNull();
	});
});

describe('projectFamilyTree', () => {
	it('replaces numeric IDs with opaque tokens, strips sensitive fields, and filters dangling edges', () => {
		const raw: FamilyTreeResponse = {
			rootPersonId: 10,
			upDepth: 5,
			downDepth: 5,
			nodes: [
				{
					id: 10,
					fullName: 'Budi Santoso',
					dateOfBirth: '1978-03-15',
					dateOfDeath: null,
					placeOfBirth: 'Surabaya',
					sex: 'M',
					alias: 'Mas Budi',
					generationOffset: 0
				},
				{
					id: 11,
					fullName: 'Dewi Lestari',
					dateOfBirth: '1979-01-30',
					dateOfDeath: '2021-11-02',
					placeOfBirth: 'Bandung',
					sex: 'F',
					alias: '  ',
					generationOffset: 0
				},
				{
					id: 12,
					fullName: 'Adi Pratama',
					dateOfBirth: null,
					dateOfDeath: null,
					placeOfBirth: null,
					sex: null,
					alias: null,
					generationOffset: 1
				}
			],
			parentChildEdges: [
				{ relationshipId: 1, parentId: 10, childId: 12 },
				{ relationshipId: 2, parentId: 10, childId: 12 }, // duplicate
				{ relationshipId: 3, parentId: 999, childId: 12 } // dangling parent
			],
			partnershipEdges: [
				{
					relationshipId: 4,
					personAId: 10,
					personBId: 11,
					status: 'EX_SPOUSE',
					startDate: '1995-02-01',
					endDate: '1997-09-12'
				},
				{
					relationshipId: 5,
					personAId: 11,
					personBId: 10,
					status: 'EX_SPOUSE',
					startDate: '1995-02-01',
					endDate: '1997-09-12'
				} // reversed duplicate
			]
		};

		const projected = projectFamilyTree(raw, 42, { upDepth: 5, downDepth: 5 });

		expect(projected.rootPersonId).toMatch(PERSON_TOKEN_PATTERN);
		expect(projected.maxDepth).toBe(MAX_TREE_DEPTH);
		expect(projected.nodes).toHaveLength(3);

		const budi = projected.nodes.find((n) => n.fullName === 'Budi Santoso')!;
		expect(budi.id).toBe(projected.rootPersonId);
		expect(budi.birthYear).toBe('1978');
		expect(budi.deathYear).toBeNull();
		expect(budi.isDeceased).toBe(false);
		expect(budi.alias).toBe('Mas Budi');
		expect('placeOfBirth' in budi).toBe(false);
		expect('dateOfBirth' in budi).toBe(false);

		const dewi = projected.nodes.find((n) => n.fullName === 'Dewi Lestari')!;
		expect(dewi.isDeceased).toBe(true);
		expect(dewi.deathYear).toBe('2021');
		expect(dewi.alias).toBeNull();

		expect(projected.parentChildEdges).toHaveLength(1);
		expect(projected.parentChildEdges[0].parentId).toBe(budi.id);

		expect(projected.partnershipEdges).toHaveLength(1);
		expect(projected.partnershipEdges[0].status).toBe('EX_SPOUSE');
	});

	it('assigns birthOrder oldest-first for full/partial dates and orders undated nodes by numeric ID last', () => {
		const raw: FamilyTreeResponse = {
			rootPersonId: 1,
			upDepth: 5,
			downDepth: 5,
			nodes: [
				{
					id: 30,
					fullName: 'Undated High ID',
					dateOfBirth: null,
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'M',
					alias: null,
					generationOffset: 1
				},
				{
					id: 10,
					fullName: 'Year Only 1980',
					dateOfBirth: '1980',
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'F',
					alias: null,
					generationOffset: 1
				},
				{
					id: 12,
					fullName: 'Undated Low ID',
					dateOfBirth: null,
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'M',
					alias: null,
					generationOffset: 1
				},
				{
					id: 25,
					fullName: 'Born March 1980',
					dateOfBirth: '1980-03-15',
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'F',
					alias: null,
					generationOffset: 1
				},
				{
					id: 20,
					fullName: 'Born Jan 1980',
					dateOfBirth: '1980-01-02',
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'M',
					alias: null,
					generationOffset: 1
				},
				{
					id: 15,
					fullName: 'Born 1975',
					dateOfBirth: '1975',
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'M',
					alias: null,
					generationOffset: 1
				},
				{
					id: 1,
					fullName: 'Parent',
					dateOfBirth: '1950-05-01',
					dateOfDeath: null,
					placeOfBirth: null,
					sex: 'M',
					alias: null,
					generationOffset: 0
				}
			],
			parentChildEdges: [],
			partnershipEdges: []
		};

		const projected = projectFamilyTree(raw, 42, { upDepth: 5, downDepth: 5 });
		const orderedNames = [...projected.nodes]
			.sort((a, b) => a.birthOrder - b.birthOrder)
			.map((n) => n.fullName);

		expect(orderedNames).toEqual([
			'Parent',
			'Born 1975',
			'Born Jan 1980',
			'Born March 1980',
			'Year Only 1980',
			'Undated Low ID',
			'Undated High ID'
		]);
	});
});
