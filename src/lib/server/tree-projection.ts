import type { FamilyTreeResponse, PersonSex } from '#lib/types/api.js';
import type {
	ProjectedFamilyTree,
	ProjectedTreeNode,
	ProjectedTreeParentChildEdge,
	ProjectedTreePartnershipEdge
} from '#lib/types/tree.js';
import { encodePersonId } from './person-id.js';

export const DEFAULT_TREE_UP_DEPTH = 5;
export const DEFAULT_TREE_DOWN_DEPTH = 5;
export const MIN_TREE_DEPTH = 1;
/**
 * Hard BFF traversal depth ceiling (SECURITY_STANDARD.md §5).
 * TODO: Enforce an equivalent hard cap on the Spring Boot `/persons/{id}/tree` endpoint as well.
 */
export const MAX_TREE_DEPTH = 20;

const ISO_DATE_PATTERN = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/;
const YEAR_PATTERN = /\b(\d{4})\b/;

export interface ParsedBirthDate {
	year: number;
	month: number | null;
	day: number | null;
}

export function parseBirthDate(dateValue: string | null | undefined): ParsedBirthDate | null {
	if (!dateValue) return null;
	const trimmed = dateValue.trim();
	if (!trimmed) return null;

	const isoMatch = ISO_DATE_PATTERN.exec(trimmed);
	if (isoMatch) {
		const year = Number.parseInt(isoMatch[1], 10);
		const month = isoMatch[2] ? Number.parseInt(isoMatch[2], 10) : null;
		const day = isoMatch[3] ? Number.parseInt(isoMatch[3], 10) : null;
		return {
			year,
			month: month !== null && month >= 1 && month <= 12 ? month : null,
			day: day !== null && day >= 1 && day <= 31 ? day : null
		};
	}

	const yearMatch = YEAR_PATTERN.exec(trimmed);
	if (yearMatch) {
		return {
			year: Number.parseInt(yearMatch[1], 10),
			month: null,
			day: null
		};
	}

	return null;
}

function compareBirthSortEntries(
	a: { parsedDate: ParsedBirthDate | null; rawId: number },
	b: { parsedDate: ParsedBirthDate | null; rawId: number }
): number {
	if (a.parsedDate && b.parsedDate) {
		if (a.parsedDate.year !== b.parsedDate.year) {
			return a.parsedDate.year - b.parsedDate.year;
		}
		const monthA = a.parsedDate.month ?? 13;
		const monthB = b.parsedDate.month ?? 13;
		if (monthA !== monthB) {
			return monthA - monthB;
		}
		const dayA = a.parsedDate.day ?? 32;
		const dayB = b.parsedDate.day ?? 32;
		if (dayA !== dayB) {
			return dayA - dayB;
		}
		return a.rawId - b.rawId;
	}
	if (a.parsedDate) return -1;
	if (b.parsedDate) return 1;
	return a.rawId - b.rawId;
}

export function parseTreeDepthParam(raw: string | null, defaultValue: number): number {
	if (!raw) return defaultValue;
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) return defaultValue;
	const parsed = Number.parseInt(trimmed, 10);
	if (!Number.isFinite(parsed)) return defaultValue;
	return Math.min(MAX_TREE_DEPTH, Math.max(MIN_TREE_DEPTH, parsed));
}

export function extractYear(dateValue: string | null | undefined): string | null {
	if (!dateValue) return null;
	const trimmed = dateValue.trim();
	const approxMatch = /^(\d{4})~$/.exec(trimmed);
	if (approxMatch) return `${approxMatch[1]}~`;
	const match = YEAR_PATTERN.exec(trimmed);
	return match ? match[1] : null;
}

function normalizeSex(sex: PersonSex | null | undefined): PersonSex | null {
	return sex === 'M' || sex === 'F' ? sex : null;
}

function normalizeOptionalString(value: string | null | undefined): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/**
 * Projects a raw Spring Boot FamilyTreeResponse into a client-safe ProjectedFamilyTree:
 * - Replaces all numeric person IDs with opaque family-scoped tokens.
 * - Drops unused PII (placeOfBirth, exact birth/death dates beyond year).
 * - Deduplicates nodes and edges and filters out edges referencing missing nodes.
 */
export function projectFamilyTree(
	response: FamilyTreeResponse,
	familyId: number | null,
	clampedDepths: { upDepth: number; downDepth: number }
): ProjectedFamilyTree {
	const tokenByNumericId = new Map<number, string>();
	const sortEntries: Array<{
		token: string;
		parsedDate: ParsedBirthDate | null;
		rawId: number;
	}> = [];
	const nodes: ProjectedTreeNode[] = [];

	for (const raw of response.nodes ?? []) {
		if (tokenByNumericId.has(raw.id)) continue;
		const token = encodePersonId(raw.id, familyId);
		tokenByNumericId.set(raw.id, token);
		sortEntries.push({
			token,
			parsedDate: parseBirthDate(raw.dateOfBirth),
			rawId: raw.id
		});

		const dateOfDeath = normalizeOptionalString(raw.dateOfDeath);
		nodes.push({
			id: token,
			fullName: raw.fullName,
			alias: normalizeOptionalString(raw.alias),
			sex: normalizeSex(raw.sex),
			birthYear: extractYear(raw.dateOfBirth),
			deathYear: extractYear(dateOfDeath),
			isDeceased: dateOfDeath !== null,
			generationOffset: Number.isFinite(raw.generationOffset) ? raw.generationOffset : 0,
			birthOrder: 0
		});
	}

	sortEntries.sort(compareBirthSortEntries);
	const birthOrderByToken = new Map<string, number>();
	for (let index = 0; index < sortEntries.length; index++) {
		birthOrderByToken.set(sortEntries[index].token, index);
	}
	for (const node of nodes) {
		node.birthOrder = birthOrderByToken.get(node.id) ?? Number.MAX_SAFE_INTEGER;
	}

	const rootToken =
		tokenByNumericId.get(response.rootPersonId) ?? encodePersonId(response.rootPersonId, familyId);

	const parentChildEdges: ProjectedTreeParentChildEdge[] = [];
	const seenParentChild = new Set<string>();
	for (const edge of response.parentChildEdges ?? []) {
		const parentId = tokenByNumericId.get(edge.parentId);
		const childId = tokenByNumericId.get(edge.childId);
		if (!parentId || !childId || parentId === childId) continue;
		const key = `${parentId}->${childId}`;
		if (seenParentChild.has(key)) continue;
		seenParentChild.add(key);
		parentChildEdges.push({ parentId, childId });
	}

	const partnershipEdges: ProjectedTreePartnershipEdge[] = [];
	const seenPartnerships = new Set<string>();
	for (const edge of response.partnershipEdges ?? []) {
		const personAId = tokenByNumericId.get(edge.personAId);
		const personBId = tokenByNumericId.get(edge.personBId);
		if (!personAId || !personBId || personAId === personBId) continue;
		const canonicalKey =
			personAId < personBId ? `${personAId}::${personBId}` : `${personBId}::${personAId}`;
		if (seenPartnerships.has(canonicalKey)) continue;
		seenPartnerships.add(canonicalKey);
		partnershipEdges.push({
			personAId,
			personBId,
			status: edge.status === 'EX_SPOUSE' ? 'EX_SPOUSE' : 'SPOUSE',
			startDate: normalizeOptionalString(edge.startDate),
			endDate: normalizeOptionalString(edge.endDate)
		});
	}

	return {
		rootPersonId: rootToken,
		upDepth: clampedDepths.upDepth,
		downDepth: clampedDepths.downDepth,
		maxDepth: MAX_TREE_DEPTH,
		nodes,
		parentChildEdges,
		partnershipEdges
	};
}
