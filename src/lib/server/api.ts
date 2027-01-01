import { SPRING_API_BASE_URL } from '$app/env/private';
import type {
	AdditionalFieldResponse,
	AuthTokenResponse,
	BackupInspectResponse,
	BackupJobResponse,
	BackupRestoreOutcome,
	BackupRestoreResponse,
	ChangePasswordRequest,
	ChangeRequestResponse,
	ChangeRequestStatus,
	ChangeRequestType,
	CreateAdditionalFieldRequest,
	CreateFamilyRequest,
	CreateParentChildRequest,
	CreatePartnershipRequest,
	CreatePersonRequest,
	CreateUserRequest,
	FamilyResponse,
	FamilyTreeResponse,
	ImportResultResponse,
	LoginRequest,
	MutationOutcome,
	ParentChildResponse,
	PartnershipResponse,
	PersonPhotoResponse,
	PersonResponse,
	PersonSearchRequest,
	ProblemDetail,
	ReviewChangeRequestRequest,
	SpringPage,
	SwitchFamilyRequest,
	UpdateAdditionalFieldRequest,
	UpdateFamilyRequest,
	UpdatePartnershipRequest,
	UpdatePasswordRequest,
	UpdatePersonRequest,
	UpdateUserRequest,
	UserResponse
} from '#lib/types/api.js';

const DEFAULT_TIMEOUT_MS = 10_000;
const IMPORT_TIMEOUT_MS = 60_000;
const BACKUP_INSPECT_TIMEOUT_MS = 120_000;
const BACKUP_RESTORE_SUBMIT_TIMEOUT_MS = 120_000;
const BACKUP_EXPORT_TIMEOUT_MS = 15 * 60 * 1000;

export class ApiError extends Error {
	readonly status: number;
	readonly problem: ProblemDetail | null;

	constructor(status: number, message: string, problem: ProblemDetail | null = null) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.problem = problem;
	}
}

interface ApiRequestOptions {
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	body?: unknown;
	token?: string | null;
	timeoutMs?: number;
}

function getApiBaseUrl(): string {
	let baseUrl = SPRING_API_BASE_URL;
	while (baseUrl.endsWith('/')) {
		baseUrl = baseUrl.slice(0, -1);
	}
	return baseUrl;
}

export async function apiRequestWithStatus<T>(
	path: string,
	options: ApiRequestOptions = {}
): Promise<{ status: number; data: T }> {
	const { method = 'GET', body, token, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
	const headers = new Headers({
		Accept: 'application/json'
	});

	if (token) {
		headers.set('Authorization', `Bearer ${token}`);
	}

	let requestBody: BodyInit | undefined;
	if (body instanceof FormData) {
		requestBody = body;
	} else if (body !== undefined) {
		headers.set('Content-Type', 'application/json');
		requestBody = JSON.stringify(body);
	}

	const normalizedPath = path.startsWith('/') ? path : `/${path}`;
	const response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, {
		method,
		headers,
		body: requestBody,
		signal: AbortSignal.timeout(timeoutMs)
	});

	if (!response.ok) {
		let problem: ProblemDetail | null = null;
		try {
			const parsed = (await response.json()) as ProblemDetail;
			if (parsed && typeof parsed === 'object') {
				problem = parsed;
			}
		} catch {
			// Ignore non-JSON error bodies
		}

		const message =
			problem?.detail || problem?.title || `Request failed with status ${response.status}`;
		throw new ApiError(response.status, message, problem);
	}

	if (response.status === 204) {
		return { status: response.status, data: undefined as T };
	}

	const text = await response.text();
	if (!text) {
		return { status: response.status, data: undefined as T };
	}

	return { status: response.status, data: JSON.parse(text) as T };
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
	const result = await apiRequestWithStatus<T>(path, options);
	return result.data;
}

function toMutationOutcome<T>(status: number, data: unknown): MutationOutcome<T> {
	if (status === 202) {
		return {
			applied: false,
			changeRequest: data as ChangeRequestResponse
		};
	}
	return {
		applied: true,
		data: data as T
	};
}

export async function loginWithCredentials(credentials: LoginRequest): Promise<AuthTokenResponse> {
	return apiRequest<AuthTokenResponse>('/auth/login', {
		method: 'POST',
		body: credentials
	});
}

export async function switchFamily(
	token: string,
	request: SwitchFamilyRequest
): Promise<AuthTokenResponse> {
	return apiRequest<AuthTokenResponse>('/auth/switch-family', {
		method: 'POST',
		body: request,
		token
	});
}

export async function getCurrentUser(token: string): Promise<UserResponse> {
	return apiRequest<UserResponse>('/auth/me', {
		method: 'GET',
		token
	});
}

export async function changeOwnPassword(
	token: string,
	request: ChangePasswordRequest
): Promise<void> {
	await apiRequest<void>('/auth/change-password', {
		method: 'POST',
		body: request,
		token
	});
}

export async function getUsers(
	token: string,
	options: { familyId?: number | null; page?: number; size?: number; sort?: string } = {}
): Promise<SpringPage<UserResponse>> {
	const params = new URLSearchParams();
	if (typeof options.familyId === 'number' && Number.isInteger(options.familyId)) {
		params.set('familyId', String(options.familyId));
	}
	params.set('page', String(options.page ?? 0));
	params.set('size', String(options.size ?? 20));
	params.set('sort', options.sort ?? 'username,asc');

	return apiRequest<SpringPage<UserResponse>>(`/users?${params.toString()}`, {
		method: 'GET',
		token
	});
}

export async function getUserById(token: string, id: number): Promise<UserResponse> {
	return apiRequest<UserResponse>(`/users/${id}`, {
		method: 'GET',
		token
	});
}

export async function createUser(token: string, request: CreateUserRequest): Promise<UserResponse> {
	return apiRequest<UserResponse>('/users', {
		method: 'POST',
		body: request,
		token
	});
}

export async function updateUser(
	token: string,
	id: number,
	request: UpdateUserRequest
): Promise<UserResponse> {
	return apiRequest<UserResponse>(`/users/${id}`, {
		method: 'PUT',
		body: request,
		token
	});
}

export async function deleteUser(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/users/${id}`, {
		method: 'DELETE',
		token
	});
}

export async function resetUserPassword(
	token: string,
	id: number,
	request: UpdatePasswordRequest
): Promise<void> {
	await apiRequest<void>(`/users/${id}/password`, {
		method: 'PATCH',
		body: request,
		token
	});
}

export async function unlockUser(token: string, id: number): Promise<UserResponse> {
	return apiRequest<UserResponse>(`/users/${id}/unlock`, {
		method: 'POST',
		token
	});
}

export async function getFamilies(
	token: string,
	options: { page?: number; size?: number; sort?: string } = {}
): Promise<SpringPage<FamilyResponse>> {
	const params = new URLSearchParams();
	params.set('page', String(options.page ?? 0));
	params.set('size', String(options.size ?? 100));
	params.set('sort', options.sort ?? 'name,asc');

	return apiRequest<SpringPage<FamilyResponse>>(`/families?${params.toString()}`, {
		method: 'GET',
		token
	});
}

export async function createFamily(
	token: string,
	request: CreateFamilyRequest
): Promise<FamilyResponse> {
	return apiRequest<FamilyResponse>('/families', {
		method: 'POST',
		body: request,
		token
	});
}

export async function updateFamily(
	token: string,
	id: number,
	request: UpdateFamilyRequest
): Promise<FamilyResponse> {
	return apiRequest<FamilyResponse>(`/families/${id}`, {
		method: 'PUT',
		body: request,
		token
	});
}

export async function deleteFamily(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/families/${id}`, {
		method: 'DELETE',
		token
	});
}

export async function logoutSession(token: string): Promise<void> {
	await apiRequest<void>('/auth/logout', {
		method: 'POST',
		token
	});
}

export async function getAdditionalFields(token: string): Promise<AdditionalFieldResponse[]> {
	return apiRequest<AdditionalFieldResponse[]>('/additional-fields', {
		method: 'GET',
		token
	});
}

export async function createAdditionalField(
	token: string,
	request: CreateAdditionalFieldRequest
): Promise<AdditionalFieldResponse> {
	return apiRequest<AdditionalFieldResponse>('/additional-fields', {
		method: 'POST',
		body: request,
		token
	});
}

export async function updateAdditionalField(
	token: string,
	id: number,
	request: UpdateAdditionalFieldRequest
): Promise<AdditionalFieldResponse> {
	return apiRequest<AdditionalFieldResponse>(`/additional-fields/${id}`, {
		method: 'PUT',
		body: request,
		token
	});
}

export async function deleteAdditionalField(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/additional-fields/${id}`, {
		method: 'DELETE',
		token
	});
}

export interface FamTreeImportFiles {
	genFile: File;
	datFile: File;
	namFile: File;
}

export interface FamTreeImportOptions {
	resetBeforeImport?: boolean;
}

export async function importFamTree(
	token: string,
	files: FamTreeImportFiles,
	options?: FamTreeImportOptions
): Promise<ImportResultResponse> {
	const formData = new FormData();
	formData.set('genFile', files.genFile, files.genFile.name);
	formData.set('datFile', files.datFile, files.datFile.name);
	formData.set('namFile', files.namFile, files.namFile.name);

	const params = new URLSearchParams();
	if (options?.resetBeforeImport !== undefined) {
		params.set('resetBeforeImport', String(options.resetBeforeImport));
	}
	const query = params.toString();
	const path = query ? `/imports/famtree?${query}` : '/imports/famtree';

	return apiRequest<ImportResultResponse>(path, {
		method: 'POST',
		body: formData,
		token,
		timeoutMs: IMPORT_TIMEOUT_MS
	});
}

export async function createPerson(
	token: string,
	request: CreatePersonRequest
): Promise<PersonResponse> {
	return apiRequest<PersonResponse>('/persons', {
		method: 'POST',
		body: request,
		token
	});
}

export async function getPersonById(token: string, id: number): Promise<PersonResponse> {
	return apiRequest<PersonResponse>(`/persons/${id}`, {
		method: 'GET',
		token
	});
}

export async function updatePerson(
	token: string,
	id: number,
	request: UpdatePersonRequest
): Promise<MutationOutcome<PersonResponse>> {
	const { status, data } = await apiRequestWithStatus<PersonResponse | ChangeRequestResponse>(
		`/persons/${id}`,
		{
			method: 'PUT',
			body: request,
			token
		}
	);
	return toMutationOutcome<PersonResponse>(status, data);
}

export async function getPersonParents(
	token: string,
	personId: number
): Promise<ParentChildResponse[]> {
	return apiRequest<ParentChildResponse[]>(`/persons/${personId}/parents`, {
		method: 'GET',
		token
	});
}

export async function getPersonChildren(
	token: string,
	personId: number
): Promise<ParentChildResponse[]> {
	return apiRequest<ParentChildResponse[]>(`/persons/${personId}/children`, {
		method: 'GET',
		token
	});
}

export async function getPersonPartnerships(
	token: string,
	personId: number
): Promise<PartnershipResponse[]> {
	return apiRequest<PartnershipResponse[]>(`/persons/${personId}/partnerships`, {
		method: 'GET',
		token
	});
}

export async function fetchPersonPhotoBinary(
	token: string,
	personId: number,
	photoId: number
): Promise<{ contentType: string; body: ArrayBuffer }> {
	const response = await fetch(`${getApiBaseUrl()}/persons/${personId}/photos/${photoId}`, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${token}`
		},
		signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS)
	});

	if (!response.ok) {
		throw new ApiError(response.status, `Photo download failed with status ${response.status}`);
	}

	const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
	const body = await response.arrayBuffer();
	return { contentType, body };
}

const PRINTOUT_TIMEOUT_MS = 30_000;

export interface PersonPrintoutOptions {
	upDepth?: number;
	downDepth?: number;
	download?: boolean;
}

export async function fetchPersonPrintoutPdf(
	token: string,
	personId: number,
	options: PersonPrintoutOptions = {}
): Promise<{ contentType: string; body: ArrayBuffer }> {
	const params = new URLSearchParams();
	if (options.upDepth !== undefined) {
		params.set('upDepth', String(options.upDepth));
	}
	if (options.downDepth !== undefined) {
		params.set('downDepth', String(options.downDepth));
	}
	if (options.download !== undefined) {
		params.set('download', String(options.download));
	}
	const query = params.toString();
	const url = `${getApiBaseUrl()}/persons/${personId}/printout${query ? `?${query}` : ''}`;

	const response = await fetch(url, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'application/pdf'
		},
		signal: AbortSignal.timeout(PRINTOUT_TIMEOUT_MS)
	});

	if (!response.ok) {
		throw new ApiError(
			response.status,
			`Printout generation failed with status ${response.status}`
		);
	}

	const contentType = response.headers.get('content-type') ?? 'application/pdf';
	const body = await response.arrayBuffer();
	return { contentType, body };
}

export async function deletePerson(token: string, id: number): Promise<MutationOutcome<void>> {
	const { status, data } = await apiRequestWithStatus<void | ChangeRequestResponse>(
		`/persons/${id}`,
		{
			method: 'DELETE',
			token
		}
	);
	return toMutationOutcome<void>(status, data);
}

export async function searchPersons(
	token: string,
	request: PersonSearchRequest,
	options: { page?: number; size?: number; sort?: string } = {}
): Promise<SpringPage<PersonResponse>> {
	const params = new URLSearchParams();
	params.set('page', String(options.page ?? 0));
	params.set('size', String(options.size ?? 10));
	if (options.sort) {
		params.set('sort', options.sort);
	}

	return apiRequest<SpringPage<PersonResponse>>(`/persons/search?${params.toString()}`, {
		method: 'POST',
		body: request,
		token
	});
}

export async function uploadPersonPhoto(
	token: string,
	personId: number,
	file: File,
	options: { caption?: string; primary?: boolean } = {}
): Promise<MutationOutcome<PersonPhotoResponse>> {
	const formData = new FormData();
	formData.set('file', file, file.name);
	if (options.caption) {
		formData.set('caption', options.caption);
	}
	const params = new URLSearchParams();
	if (options.primary !== undefined) {
		params.set('primary', String(options.primary));
	}
	const query = params.toString();

	const { status, data } = await apiRequestWithStatus<PersonPhotoResponse | ChangeRequestResponse>(
		`/persons/${personId}/photos${query ? `?${query}` : ''}`,
		{
			method: 'POST',
			body: formData,
			token
		}
	);
	return toMutationOutcome<PersonPhotoResponse>(status, data);
}

export async function deletePersonPhoto(
	token: string,
	personId: number,
	photoId: number
): Promise<MutationOutcome<void>> {
	const { status, data } = await apiRequestWithStatus<void | ChangeRequestResponse>(
		`/persons/${personId}/photos/${photoId}`,
		{
			method: 'DELETE',
			token
		}
	);
	return toMutationOutcome<void>(status, data);
}

export async function createParentChild(
	token: string,
	request: CreateParentChildRequest
): Promise<MutationOutcome<ParentChildResponse>> {
	const { status, data } = await apiRequestWithStatus<ParentChildResponse | ChangeRequestResponse>(
		'/relationships/parent-child',
		{
			method: 'POST',
			body: request,
			token
		}
	);
	return toMutationOutcome<ParentChildResponse>(status, data);
}

export async function deleteParentChild(token: string, id: number): Promise<MutationOutcome<void>> {
	const { status, data } = await apiRequestWithStatus<void | ChangeRequestResponse>(
		`/relationships/parent-child/${id}`,
		{
			method: 'DELETE',
			token
		}
	);
	return toMutationOutcome<void>(status, data);
}

export async function createPartnership(
	token: string,
	request: CreatePartnershipRequest
): Promise<MutationOutcome<PartnershipResponse>> {
	const { status, data } = await apiRequestWithStatus<PartnershipResponse | ChangeRequestResponse>(
		'/relationships/partnerships',
		{
			method: 'POST',
			body: request,
			token
		}
	);
	return toMutationOutcome<PartnershipResponse>(status, data);
}

export async function updatePartnership(
	token: string,
	id: number,
	request: UpdatePartnershipRequest
): Promise<MutationOutcome<PartnershipResponse>> {
	const { status, data } = await apiRequestWithStatus<PartnershipResponse | ChangeRequestResponse>(
		`/relationships/partnerships/${id}`,
		{
			method: 'PUT',
			body: request,
			token
		}
	);
	return toMutationOutcome<PartnershipResponse>(status, data);
}

export async function deletePartnership(token: string, id: number): Promise<MutationOutcome<void>> {
	const { status, data } = await apiRequestWithStatus<void | ChangeRequestResponse>(
		`/relationships/partnerships/${id}`,
		{
			method: 'DELETE',
			token
		}
	);
	return toMutationOutcome<void>(status, data);
}

export async function getFamilyTree(
	token: string,
	personId: number,
	options: { upDepth?: number; downDepth?: number } = {}
): Promise<FamilyTreeResponse> {
	const params = new URLSearchParams();
	if (options.upDepth !== undefined) {
		params.set('upDepth', String(options.upDepth));
	}
	if (options.downDepth !== undefined) {
		params.set('downDepth', String(options.downDepth));
	}
	const query = params.toString();

	return apiRequest<FamilyTreeResponse>(`/persons/${personId}/tree${query ? `?${query}` : ''}`, {
		method: 'GET',
		token
	});
}

export async function getChangeRequests(
	token: string,
	options: {
		status?: ChangeRequestStatus;
		type?: ChangeRequestType;
		page?: number;
		size?: number;
		sort?: string;
	} = {}
): Promise<SpringPage<ChangeRequestResponse>> {
	const params = new URLSearchParams();
	if (options.status) {
		params.set('status', options.status);
	}
	if (options.type) {
		params.set('type', options.type);
	}
	params.set('page', String(options.page ?? 0));
	params.set('size', String(options.size ?? 20));
	params.set('sort', options.sort ?? 'createdAt,desc');

	return apiRequest<SpringPage<ChangeRequestResponse>>(`/change-requests?${params.toString()}`, {
		method: 'GET',
		token
	});
}

export async function getChangeRequestById(
	token: string,
	id: number
): Promise<ChangeRequestResponse> {
	return apiRequest<ChangeRequestResponse>(`/change-requests/${id}`, {
		method: 'GET',
		token
	});
}

export async function approveChangeRequest(
	token: string,
	id: number,
	request?: ReviewChangeRequestRequest
): Promise<ChangeRequestResponse> {
	return apiRequest<ChangeRequestResponse>(`/change-requests/${id}/approve`, {
		method: 'POST',
		body: request ?? {},
		token
	});
}

export async function rejectChangeRequest(
	token: string,
	id: number,
	request?: ReviewChangeRequestRequest
): Promise<ChangeRequestResponse> {
	return apiRequest<ChangeRequestResponse>(`/change-requests/${id}/reject`, {
		method: 'POST',
		body: request ?? {},
		token
	});
}

export async function cancelChangeRequest(
	token: string,
	id: number
): Promise<ChangeRequestResponse> {
	return apiRequest<ChangeRequestResponse>(`/change-requests/${id}/cancel`, {
		method: 'POST',
		token
	});
}

export async function fetchStagedPhotoBinary(
	token: string,
	id: number
): Promise<{ contentType: string; body: ArrayBuffer }> {
	const response = await fetch(`${getApiBaseUrl()}/change-requests/${id}/staged-photo`, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${token}`
		},
		signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS)
	});

	if (!response.ok) {
		throw new ApiError(
			response.status,
			`Staged photo download failed with status ${response.status}`
		);
	}

	const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
	const body = await response.arrayBuffer();
	return { contentType, body };
}

export interface BackupExportStreamResult {
	body: ReadableStream<Uint8Array>;
	contentType: string;
	contentDisposition: string | null;
	contentLength: string | null;
}

async function fetchBackupExportStream(
	token: string,
	path: '/backups/family' | '/backups/system'
): Promise<BackupExportStreamResult> {
	const response = await fetch(`${getApiBaseUrl()}${path}`, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: 'application/zip, application/octet-stream'
		},
		signal: AbortSignal.timeout(BACKUP_EXPORT_TIMEOUT_MS)
	});

	if (!response.ok) {
		let problem: ProblemDetail | null = null;
		try {
			const parsed = (await response.json()) as ProblemDetail;
			if (parsed && typeof parsed === 'object') {
				problem = parsed;
			}
		} catch {
			// Ignore non-JSON error bodies
		}
		const message =
			problem?.detail || problem?.title || `Backup export failed with status ${response.status}`;
		throw new ApiError(response.status, message, problem);
	}

	if (!response.body) {
		throw new ApiError(502, 'Backup export returned an empty stream.');
	}

	return {
		body: response.body,
		contentType: response.headers.get('content-type') ?? 'application/zip',
		contentDisposition: response.headers.get('content-disposition'),
		contentLength: response.headers.get('content-length')
	};
}

export async function exportFamilyBackupStream(token: string): Promise<BackupExportStreamResult> {
	return fetchBackupExportStream(token, '/backups/family');
}

export async function exportSystemBackupStream(token: string): Promise<BackupExportStreamResult> {
	return fetchBackupExportStream(token, '/backups/system');
}

export async function inspectBackupArchive(
	token: string,
	file: File
): Promise<BackupInspectResponse> {
	const formData = new FormData();
	formData.set('file', file, file.name);

	return apiRequest<BackupInspectResponse>('/backups/inspect', {
		method: 'POST',
		body: formData,
		token,
		timeoutMs: BACKUP_INSPECT_TIMEOUT_MS
	});
}

function toBackupRestoreOutcome(status: number, data: unknown): BackupRestoreOutcome {
	if (
		status === 202 ||
		(typeof data === 'object' && data !== null && 'jobId' in data && 'status' in data)
	) {
		return {
			async: true,
			job: data as BackupJobResponse
		};
	}
	return {
		async: false,
		result: data as BackupRestoreResponse
	};
}

export interface FamilyBackupRestoreOptions {
	updateFamilyMetadata?: boolean;
	async?: boolean;
}

export async function restoreFamilyBackup(
	token: string,
	file: File,
	options: FamilyBackupRestoreOptions = {}
): Promise<BackupRestoreOutcome> {
	const formData = new FormData();
	formData.set('file', file, file.name);

	const params = new URLSearchParams();
	if (options.updateFamilyMetadata !== undefined) {
		params.set('updateFamilyMetadata', String(options.updateFamilyMetadata));
	}
	params.set('async', String(options.async ?? true));

	const { status, data } = await apiRequestWithStatus<BackupJobResponse | BackupRestoreResponse>(
		`/backups/family/restore?${params.toString()}`,
		{
			method: 'POST',
			body: formData,
			token,
			timeoutMs: BACKUP_RESTORE_SUBMIT_TIMEOUT_MS
		}
	);
	return toBackupRestoreOutcome(status, data);
}

export interface SystemBackupRestoreOptions {
	async?: boolean;
}

export async function restoreSystemBackup(
	token: string,
	file: File,
	options: SystemBackupRestoreOptions = {}
): Promise<BackupRestoreOutcome> {
	const formData = new FormData();
	formData.set('file', file, file.name);

	const params = new URLSearchParams();
	params.set('async', String(options.async ?? true));

	const { status, data } = await apiRequestWithStatus<BackupJobResponse | BackupRestoreResponse>(
		`/backups/system/restore?${params.toString()}`,
		{
			method: 'POST',
			body: formData,
			token,
			timeoutMs: BACKUP_RESTORE_SUBMIT_TIMEOUT_MS
		}
	);
	return toBackupRestoreOutcome(status, data);
}

export async function getBackupJob(token: string, jobId: string): Promise<BackupJobResponse> {
	return apiRequest<BackupJobResponse>(`/backups/jobs/${encodeURIComponent(jobId)}`, {
		method: 'GET',
		token
	});
}
