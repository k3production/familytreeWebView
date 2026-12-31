import type {
	CreateParentChildRequest,
	CreatePartnershipRequest,
	CreatePersonRequest,
	PersonSearchRequest,
	UpdatePartnershipRequest,
	UpdatePersonRequest
} from '#lib/types/api.js';
import type {
	BffErrorCode,
	BffErrorPayload,
	ProjectedParentChild,
	ProjectedPartnership,
	ProjectedPersonSummary,
	ProjectedPhotoUpload
} from '#lib/types/people.js';

export interface PendingApprovalResult {
	pendingApproval: true;
	changeRequestId: number;
	requestType: string;
}

export function isPendingApprovalResult(value: unknown): value is PendingApprovalResult {
	return (
		typeof value === 'object' &&
		value !== null &&
		'pendingApproval' in value &&
		(value as { pendingApproval?: unknown }).pendingApproval === true
	);
}

export class BffClientError extends Error {
	readonly status: number;
	readonly code: BffErrorCode;
	readonly fieldErrors: Record<string, string>;

	constructor(
		status: number,
		code: BffErrorCode,
		message: string,
		fieldErrors: Record<string, string> = {}
	) {
		super(message);
		this.name = 'BffClientError';
		this.status = status;
		this.code = code;
		this.fieldErrors = fieldErrors;
	}
}

export interface PeopleBffClient {
	searchPersons: (query: PersonSearchRequest, size?: number) => Promise<ProjectedPersonSummary[]>;
	getPersonById?: (personId: number) => Promise<ProjectedPersonSummary | null>;
	createPerson: (request: CreatePersonRequest) => Promise<ProjectedPersonSummary>;
	updatePerson?: (
		personId: number,
		request: UpdatePersonRequest
	) => Promise<ProjectedPersonSummary>;
	deletePerson: (personId: number) => Promise<void>;
	uploadPersonPhoto: (personId: number, file: File) => Promise<ProjectedPhotoUpload>;
	deletePersonPhoto: (personId: number, photoId: number) => Promise<void>;
	createParentChild: (request: CreateParentChildRequest) => Promise<ProjectedParentChild>;
	deleteParentChild: (id: number) => Promise<void>;
	createPartnership: (request: CreatePartnershipRequest) => Promise<ProjectedPartnership>;
	updatePartnership?: (
		id: number,
		request: UpdatePartnershipRequest
	) => Promise<ProjectedPartnership>;
	deletePartnership: (id: number) => Promise<void>;
}

async function parseErrorResponse(response: Response): Promise<BffClientError> {
	try {
		const data = (await response.json()) as Partial<BffErrorPayload>;
		const code: BffErrorCode =
			data.code ?? (response.status >= 500 ? 'SERVER_ERROR' : 'VALIDATION_ERROR');
		const message = data.message ?? `Request failed (${response.status})`;
		const fieldErrors =
			data.fieldErrors && typeof data.fieldErrors === 'object' ? data.fieldErrors : {};
		return new BffClientError(response.status, code, message, fieldErrors);
	} catch {
		return new BffClientError(
			response.status,
			response.status >= 500 ? 'SERVER_ERROR' : 'NETWORK_ERROR',
			`Request failed (${response.status})`
		);
	}
}

async function requestJson<T>(fetchFn: typeof fetch, url: string, init: RequestInit): Promise<T> {
	let response: Response;
	try {
		response = await fetchFn(url, init);
	} catch {
		throw new BffClientError(0, 'NETWORK_ERROR', 'Network error. Please try again.');
	}

	if (!response.ok) {
		throw await parseErrorResponse(response);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	return (await response.json()) as T;
}

export function createPeopleBffClient(fetchFn: typeof fetch = fetch): PeopleBffClient {
	return {
		async searchPersons(query, size = 10) {
			const res = await requestJson<{ content: ProjectedPersonSummary[] }>(
				fetchFn,
				'/people/api/search',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ ...query, size })
				}
			);
			return Array.isArray(res.content) ? res.content : [];
		},

		async getPersonById(personId) {
			try {
				return await requestJson<ProjectedPersonSummary>(
					fetchFn,
					`/people/api/persons/${personId}`,
					{
						method: 'GET'
					}
				);
			} catch (err) {
				if (err instanceof BffClientError && err.status === 404) {
					return null;
				}
				throw err;
			}
		},

		createPerson(request) {
			return requestJson<ProjectedPersonSummary>(fetchFn, '/people/api/persons', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(request)
			});
		},

		updatePerson(personId, request) {
			return requestJson<ProjectedPersonSummary>(fetchFn, `/people/api/persons/${personId}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(request)
			});
		},

		deletePerson(personId) {
			return requestJson<void>(fetchFn, `/people/api/persons/${personId}`, {
				method: 'DELETE'
			});
		},

		uploadPersonPhoto(personId, file) {
			const formData = new FormData();
			formData.set('file', file, file.name);
			return requestJson<ProjectedPhotoUpload>(fetchFn, `/people/api/persons/${personId}/photos`, {
				method: 'POST',
				body: formData
			});
		},

		deletePersonPhoto(personId, photoId) {
			return requestJson<void>(fetchFn, `/people/api/persons/${personId}/photos/${photoId}`, {
				method: 'DELETE'
			});
		},

		createParentChild(request) {
			return requestJson<ProjectedParentChild>(fetchFn, '/people/api/relationships/parent-child', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(request)
			});
		},

		deleteParentChild(id) {
			return requestJson<void>(fetchFn, `/people/api/relationships/parent-child/${id}`, {
				method: 'DELETE'
			});
		},

		createPartnership(request) {
			return requestJson<ProjectedPartnership>(fetchFn, '/people/api/relationships/partnerships', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(request)
			});
		},

		updatePartnership(id, request) {
			return requestJson<ProjectedPartnership>(
				fetchFn,
				`/people/api/relationships/partnerships/${id}`,
				{
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(request)
				}
			);
		},

		deletePartnership(id) {
			return requestJson<void>(fetchFn, `/people/api/relationships/partnerships/${id}`, {
				method: 'DELETE'
			});
		}
	};
}
