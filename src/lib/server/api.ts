import { SPRING_API_BASE_URL } from '$app/env/private';
import type {
	AdditionalFieldResponse,
	AuthTokenResponse,
	CreateAdditionalFieldRequest,
	CreateFamilyRequest,
	CreateParentChildRequest,
	CreatePartnershipRequest,
	CreatePersonRequest,
	FamilyResponse,
	FamilyTreeResponse,
	ImportResultResponse,
	LoginRequest,
	ParentChildResponse,
	PartnershipResponse,
	PersonPhotoResponse,
	PersonResponse,
	PersonSearchRequest,
	ProblemDetail,
	SpringPage,
	SwitchFamilyRequest,
	UpdateAdditionalFieldRequest,
	UpdateFamilyRequest,
	UpdatePartnershipRequest,
	UpdatePersonRequest,
	UserResponse
} from '#lib/types/api.js';

const DEFAULT_TIMEOUT_MS = 10_000;
const IMPORT_TIMEOUT_MS = 60_000;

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

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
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
		return undefined as T;
	}

	const text = await response.text();
	if (!text) {
		return undefined as T;
	}

	return JSON.parse(text) as T;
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

export async function importFamTree(
	token: string,
	files: FamTreeImportFiles
): Promise<ImportResultResponse> {
	const formData = new FormData();
	formData.set('genFile', files.genFile, files.genFile.name);
	formData.set('datFile', files.datFile, files.datFile.name);
	formData.set('namFile', files.namFile, files.namFile.name);

	return apiRequest<ImportResultResponse>('/imports/famtree', {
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
): Promise<PersonResponse> {
	return apiRequest<PersonResponse>(`/persons/${id}`, {
		method: 'PUT',
		body: request,
		token
	});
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

export async function deletePerson(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/persons/${id}`, {
		method: 'DELETE',
		token
	});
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
): Promise<PersonPhotoResponse> {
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

	return apiRequest<PersonPhotoResponse>(`/persons/${personId}/photos${query ? `?${query}` : ''}`, {
		method: 'POST',
		body: formData,
		token
	});
}

export async function deletePersonPhoto(
	token: string,
	personId: number,
	photoId: number
): Promise<void> {
	await apiRequest<void>(`/persons/${personId}/photos/${photoId}`, {
		method: 'DELETE',
		token
	});
}

export async function createParentChild(
	token: string,
	request: CreateParentChildRequest
): Promise<ParentChildResponse> {
	return apiRequest<ParentChildResponse>('/relationships/parent-child', {
		method: 'POST',
		body: request,
		token
	});
}

export async function deleteParentChild(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/relationships/parent-child/${id}`, {
		method: 'DELETE',
		token
	});
}

export async function createPartnership(
	token: string,
	request: CreatePartnershipRequest
): Promise<PartnershipResponse> {
	return apiRequest<PartnershipResponse>('/relationships/partnerships', {
		method: 'POST',
		body: request,
		token
	});
}

export async function updatePartnership(
	token: string,
	id: number,
	request: UpdatePartnershipRequest
): Promise<PartnershipResponse> {
	return apiRequest<PartnershipResponse>(`/relationships/partnerships/${id}`, {
		method: 'PUT',
		body: request,
		token
	});
}

export async function deletePartnership(token: string, id: number): Promise<void> {
	await apiRequest<void>(`/relationships/partnerships/${id}`, {
		method: 'DELETE',
		token
	});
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
