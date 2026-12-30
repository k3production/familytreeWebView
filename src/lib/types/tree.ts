import type { PartnershipStatus, PersonSex } from './api.js';

export interface ProjectedTreeNode {
	/** Opaque server-issued token used in `/tree/[id]` and `/people/[id]` URLs. */
	id: string;
	fullName: string;
	alias: string | null;
	sex: PersonSex | null;
	/** Birth year only (PII minimization). */
	birthYear: string | null;
	/** Death year only (PII minimization). */
	deathYear: string | null;
	isDeceased: boolean;
	/** Relative to the centered root person (0 = root, -1 = parents, +1 = children). */
	generationOffset: number;
	/**
	 * Opaque server-computed ordering rank for sibling placement:
	 * dated people oldest-first (full or partial dates), then undated people by numeric ID.
	 */
	birthOrder: number;
}

export interface ProjectedTreeParentChildEdge {
	parentId: string;
	childId: string;
}

export interface ProjectedTreePartnershipEdge {
	personAId: string;
	personBId: string;
	status: PartnershipStatus;
	startDate: string | null;
	endDate: string | null;
}

export interface ProjectedFamilyTree {
	rootPersonId: string;
	upDepth: number;
	downDepth: number;
	maxDepth: number;
	nodes: ProjectedTreeNode[];
	parentChildEdges: ProjectedTreeParentChildEdge[];
	partnershipEdges: ProjectedTreePartnershipEdge[];
}
