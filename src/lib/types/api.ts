export type UserRole = 'ADMIN' | 'FAMILY_ADMIN' | 'USER';
export type FamilyMembershipRole = 'FAMILY_ADMIN' | 'USER';

export interface LoginRequest {
	username: string;
	password: string;
	familyId?: number | null;
}

export interface SwitchFamilyRequest {
	familyId: number | null;
}

export interface UserFamilyMembershipSummary {
	membershipId: number;
	familyId: number;
	familyName: string;
	role: FamilyMembershipRole;
	personId: number | null;
}

export interface AuthTokenResponse {
	accessToken: string;
	tokenType: string;
	expiresIn: number;
	username: string;
	globalAdmin: boolean;
	role: UserRole;
	activeFamilyId: number | null;
	personId: number | null;
	authorities: string[];
	memberships: UserFamilyMembershipSummary[];
}

export interface UserResponse {
	id: number;
	username: string;
	fullName: string;
	email: string;
	globalAdmin: boolean;
	role: UserRole;
	enabled: boolean;
	familyId: number | null;
	personId: number | null;
	controllerAccess: Record<string, 'READ' | 'READ_WRITE'>;
	memberships: UserFamilyMembershipSummary[];
	createdAt: string;
	updatedAt: string;
}

export interface FamilyResponse {
	id: number;
	name: string;
	description?: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface CreateFamilyRequest {
	name: string;
	description?: string;
}

export interface UpdateFamilyRequest {
	name: string;
	description?: string;
}

export interface SpringPage<T> {
	content: T[];
	totalElements: number;
	totalPages: number;
	number: number;
	size: number;
	numberOfElements: number;
	first: boolean;
	last: boolean;
	empty: boolean;
}

export interface ProblemDetail {
	type?: string;
	title?: string;
	status?: number;
	detail?: string;
	instance?: string;
}

export interface SessionUser {
	username: string;
	role: UserRole | null;
	globalAdmin: boolean;
	activeFamilyId: number | null;
	authorities: string[];
	exp: number;
}

export type AdditionalFieldType = 'NUMBER' | 'STRING' | 'DATE';
export type AdditionalFieldScope = 'GLOBAL' | 'FAMILY';

export interface AdditionalFieldResponse {
	id: number;
	name: string;
	displayName: string;
	fieldType: AdditionalFieldType;
	sensitive?: boolean;
	scope?: AdditionalFieldScope;
	familyId?: number | null;
}

export interface CreateAdditionalFieldRequest {
	name: string;
	displayName: string;
	fieldType: AdditionalFieldType;
	sensitive?: boolean;
	scope?: AdditionalFieldScope;
}

export interface UpdateAdditionalFieldRequest {
	displayName: string;
	sensitive?: boolean;
}

export type ImportSource = 'FAMTREE';

export interface ImportResultResponse {
	source: ImportSource;
	personsImported: number;
	parentChildRelationshipsImported: number;
	partnershipsImported: number;
	additionalFieldDefinitionsCreated: number;
	additionalFieldValuesImported: number;
	warnings: string[];
}
