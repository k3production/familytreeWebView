import type { PartnershipStatus, PersonSex, PiiVisibility } from './api.js';

export interface ProjectedPersonSummary {
	id: number;
	/** Opaque server-issued token used in `/people/[id]` URLs. */
	urlId?: string;
	fullName: string;
	dateOfBirth: string | null;
	sex: PersonSex | null;
	alias: string | null;
}

export interface ProjectedPersonDetail {
	id: number;
	fullName: string;
	dateOfBirth: string;
	dateOfDeath: string;
	placeOfBirth: string;
	sex: '' | PersonSex;
	alias: string;
	address: string;
	piiVisibility: PiiVisibility;
	photoId: number | null;
}

export type SiblingType = 'FULL' | 'PATERNAL_HALF' | 'MATERNAL_HALF' | 'HALF';

export interface ProjectedPersonParentChild {
	relationshipId: number;
	person: ProjectedPersonSummary;
	otherParent?: ProjectedPersonSummary | null;
}

export interface ProjectedPersonSibling {
	person: ProjectedPersonSummary;
	sharedParentIds: number[];
	isHalfSibling: boolean;
	siblingType?: SiblingType;
	sharedParent?: ProjectedPersonSummary | null;
	otherParent?: ProjectedPersonSummary | null;
}

export interface ProjectedPersonPartnership {
	relationshipId: number;
	person: ProjectedPersonSummary;
	status: PartnershipStatus;
	startDate: string;
	endDate: string;
}

export interface ProjectedPhotoUpload {
	id: number;
}

export interface ProjectedParentChild {
	id: number;
	parentId: number;
	childId: number;
}

export interface ProjectedPartnership {
	id: number;
	personAId: number;
	personBId: number;
	status: PartnershipStatus;
	startDate: string | null;
	endDate: string | null;
}

export type RelationshipSuggestionKind = 'ADD_PARENT' | 'ADD_CHILD' | 'ADD_PARTNERSHIP';

export type RelationshipSuggestionScope = 'DIRECT' | 'INDIRECT';

export type RelationshipSuggestionReasonKind =
	| 'CO_PARENT'
	| 'PARENT_PARTNER'
	| 'PARTNER_CHILD'
	| 'PARENTS_UNLINKED'
	| 'CHILD_MISSING_PARTNER_PARENT';

export interface RelationshipSuggestion {
	id: string;
	kind: RelationshipSuggestionKind;
	scope: RelationshipSuggestionScope;
	/** For ADD_PARENT/ADD_CHILD: the parent. For ADD_PARTNERSHIP: person A. */
	sourcePerson: ProjectedPersonSummary;
	/** For ADD_PARENT/ADD_CHILD: the child. For ADD_PARTNERSHIP: person B. */
	targetPerson: ProjectedPersonSummary;
	suggestedStatus?: PartnershipStatus;
	reasonKind: RelationshipSuggestionReasonKind;
	reasonContextNames: string[];
	reasonPartnerStatus?: PartnershipStatus;
}

export type BffErrorCode =
	| 'UNAUTHORIZED'
	| 'FORBIDDEN'
	| 'FORBIDDEN_ORIGIN'
	| 'FAMILY_REQUIRED'
	| 'VALIDATION_ERROR'
	| 'CONFLICT'
	| 'NOT_FOUND'
	| 'SERVER_ERROR'
	| 'NETWORK_ERROR';

export interface BffErrorPayload {
	code: BffErrorCode;
	message: string;
	fieldErrors?: Record<string, string>;
}
