import type { PartnershipStatus, PersonSex, PiiVisibility } from './api.js';

export interface ProjectedPersonSummary {
	id: number;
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

export interface ProjectedPersonParentChild {
	relationshipId: number;
	person: ProjectedPersonSummary;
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
