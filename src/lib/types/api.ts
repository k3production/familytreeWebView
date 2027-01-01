export type UserRole = 'ADMIN' | 'FAMILY_ADMIN' | 'USER';
export type FamilyMembershipRole = 'FAMILY_ADMIN' | 'USER';
export type ControllerModule =
	'PERSON' | 'PERSON_PII' | 'PHOTO' | 'RELATIONSHIP' | 'TREE' | 'ADDITIONAL_FIELD';
export type AccessLevel = 'READ' | 'READ_WRITE';
export type ControllerAccessMap = Partial<Record<ControllerModule, AccessLevel>>;

export interface LoginRequest {
	username: string;
	password: string;
	familyId?: number | null;
}

export interface ChangePasswordRequest {
	currentPassword: string;
	newPassword: string;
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
	mustChangePassword?: boolean;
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
	email?: string | null;
	globalAdmin: boolean;
	role: UserRole;
	enabled: boolean;
	failedLoginAttempts?: number;
	locked?: boolean;
	lockedAt?: string | null;
	mustChangePassword?: boolean;
	familyId: number | null;
	personId: number | null;
	controllerAccess: Record<string, AccessLevel>;
	memberships: UserFamilyMembershipSummary[];
	createdAt: string;
	updatedAt: string;
}

export interface CreateUserRequest {
	username: string;
	password: string;
	fullName: string;
	email?: string;
	role: UserRole;
	enabled?: boolean;
	familyId?: number;
	personId?: number;
	controllerAccess?: ControllerAccessMap;
}

export interface UpdateUserRequest {
	fullName: string;
	email?: string;
	role: UserRole;
	enabled: boolean;
	familyId?: number;
	personId?: number | null;
	controllerAccess?: ControllerAccessMap;
}

export interface UpdatePasswordRequest {
	password: string;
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
	errors?: Record<string, string>;
	fieldErrors?: Record<string, string>;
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

export type PersonSex = 'M' | 'F';
export type PiiVisibility = 'MASKED' | 'UNMASKED_TO_PARENTS' | 'UNMASKED_TO_ALL';
export type PartnershipStatus = 'SPOUSE' | 'EX_SPOUSE';

export interface CreatePersonRequest {
	fullName: string;
	dateOfBirth?: string;
	dateOfDeath?: string;
	placeOfBirth?: string;
	sex?: PersonSex;
	alias?: string;
	address?: string;
	piiVisibility?: PiiVisibility;
}

export type UpdatePersonRequest = CreatePersonRequest;

export interface PersonSearchRequest {
	fullName?: string;
	alias?: string;
}

export interface PersonPhotoResponse {
	id: number;
	personId?: number;
	caption?: string | null;
	primary?: boolean;
	contentType?: string;
	sizeBytes?: number;
	width?: number;
	height?: number;
}

export interface PersonResponse {
	id: number;
	fullName: string;
	dateOfBirth?: string | null;
	dateOfDeath?: string | null;
	placeOfBirth?: string | null;
	sex?: PersonSex | null;
	alias?: string | null;
	address?: string | null;
	piiVisibility?: PiiVisibility | null;
	photos?: PersonPhotoResponse[];
}

export interface CreateParentChildRequest {
	parentId: number;
	childId: number;
}

export interface ParentChildResponse {
	id: number;
	parentId: number;
	childId: number;
}

export interface CreatePartnershipRequest {
	personAId: number;
	personBId: number;
	status: PartnershipStatus;
	startDate?: string;
	endDate?: string;
}

export interface UpdatePartnershipRequest {
	status: PartnershipStatus;
	startDate?: string;
	endDate?: string;
}

export interface PartnershipResponse {
	id: number;
	personAId: number;
	personBId: number;
	status: PartnershipStatus;
	startDate?: string | null;
	endDate?: string | null;
}

export interface PersonTreeNodeDto {
	id: number;
	fullName: string;
	dateOfBirth?: string | null;
	dateOfDeath?: string | null;
	placeOfBirth?: string | null;
	sex?: PersonSex | null;
	alias?: string | null;
	generationOffset: number;
}

export interface ParentChildEdgeDto {
	relationshipId: number;
	parentId: number;
	childId: number;
}

export interface PartnershipEdgeDto {
	relationshipId: number;
	personAId: number;
	personBId: number;
	status: PartnershipStatus;
	startDate?: string | null;
	endDate?: string | null;
}

export interface FamilyTreeResponse {
	rootPersonId: number;
	upDepth: number;
	downDepth: number;
	nodes: PersonTreeNodeDto[];
	parentChildEdges: ParentChildEdgeDto[];
	partnershipEdges: PartnershipEdgeDto[];
}

export type ChangeRequestType =
	| 'PERSON_UPDATE'
	| 'PERSON_DELETE'
	| 'PARENT_CHILD_CREATE'
	| 'PARENT_CHILD_DELETE'
	| 'PARTNERSHIP_CREATE'
	| 'PARTNERSHIP_UPDATE'
	| 'PARTNERSHIP_DELETE'
	| 'PHOTO_UPLOAD'
	| 'PHOTO_SET_PRIMARY'
	| 'PHOTO_DELETE';

export type ChangeRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface ChangeRequestResponse {
	id: number;
	familyId: number;
	requestType: ChangeRequestType;
	status: ChangeRequestStatus;
	targetPersonId?: number | null;
	secondaryPersonId?: number | null;
	targetEntityId?: number | null;
	payload?: Record<string, unknown> | null;
	stagedPhotoUrl?: string | null;
	requestedByUserId?: number | null;
	requestedByUsername?: string | null;
	reviewedByUserId?: number | null;
	reviewedByUsername?: string | null;
	reviewComment?: string | null;
	createdAt: string;
	reviewedAt?: string | null;
}

export interface ReviewChangeRequestRequest {
	comment?: string;
}

export type MutationOutcome<T> =
	{ applied: true; data: T } | { applied: false; changeRequest: ChangeRequestResponse };

export type BackupScope = 'SINGLE_FAMILY' | 'ALL_FAMILIES';

export type BackupJobStatus = 'QUEUED' | 'VALIDATING' | 'RESTORING' | 'COMPLETED' | 'FAILED';

export interface BackupCounts {
	families?: number;
	users?: number;
	memberships?: number;
	additionalFieldDefinitions?: number;
	persons?: number;
	personAdditionalFieldValues?: number;
	personPhotos?: number;
	parentChildRelationships?: number;
	partnershipRelationships?: number;
	changeRequests?: number;
	stagedPhotos?: number;
}

export interface BackupInspectResponse {
	scope: BackupScope;
	sourceSchemaVersion: number;
	currentSchemaVersion: number;
	migrationRequired: boolean;
	compatible: boolean;
	liquibaseChangelog?: string | null;
	exportedAt?: string | null;
	sourceFamilyId?: number | null;
	sourceFamilyName?: string | null;
	counts?: BackupCounts | null;
	warnings?: string[] | null;
	incompatibilityReason?: string | null;
}

export interface BackupRestoreResponse {
	scope: BackupScope;
	targetFamilyId?: number | null;
	sourceSchemaVersion: number;
	targetSchemaVersion: number;
	reauthenticationRequired: boolean;
	restoredCounts?: BackupCounts | null;
	membershipsRelinked?: number | null;
	warnings?: string[] | null;
}

export interface BackupJobResponse {
	jobId: string;
	scope: BackupScope;
	targetFamilyId?: number | null;
	status: BackupJobStatus;
	phase?: string | null;
	processedItems?: number | null;
	totalItems?: number | null;
	createdAt?: string | null;
	startedAt?: string | null;
	completedAt?: string | null;
	result?: BackupRestoreResponse | null;
	errorMessage?: string | null;
}

export type BackupRestoreOutcome =
	{ async: true; job: BackupJobResponse } | { async: false; result: BackupRestoreResponse };
