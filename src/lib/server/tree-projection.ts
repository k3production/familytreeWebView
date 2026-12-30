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

const YEAR_PATTERN = /\b(\d{4})\b/;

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
	const match = YEAR_PATTERN.exec(dateValue);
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
	const nodes: ProjectedTreeNode[] = [];

	for (const raw of response.nodes ?? []) {
		if (tokenByNumericId.has(raw.id)) continue;
		const token = encodePersonId(raw.id, familyId);
		tokenByNumericId.set(raw.id, token);

		const dateOfDeath = normalizeOptionalString(raw.dateOfDeath);
		nodes.push({
			id: token,
			fullName: raw.fullName,
			alias: normalizeOptionalString(raw.alias),
			sex: normalizeSex(raw.sex),
			birthYear: extractYear(raw.dateOfBirth),
			deathYear: extractYear(dateOfDeath),
			isDeceased: dateOfDeath !== null,
			generationOffset: Number.isFinite(raw.generationOffset) ? raw.generationOffset : 0
		});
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
