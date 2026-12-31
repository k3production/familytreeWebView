import type { AccessLevel, ControllerAccessMap, ControllerModule } from '#lib/types/api.js';

export const CONTROLLER_MODULES: readonly ControllerModule[] = [
	'PERSON',
	'RELATIONSHIP',
	'TREE',
	'PERSON_PII',
	'PHOTO',
	'ADDITIONAL_FIELD'
] as const;

export type ModuleAccessSelection = 'NONE' | AccessLevel;
export type ModuleAccessState = Record<ControllerModule, ModuleAccessSelection>;

export const DEFAULT_USER_MODULE_ACCESS: Readonly<ModuleAccessState> = {
	PERSON: 'READ_WRITE',
	RELATIONSHIP: 'READ_WRITE',
	TREE: 'READ',
	PERSON_PII: 'NONE',
	PHOTO: 'NONE',
	ADDITIONAL_FIELD: 'NONE'
};

export const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;
export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 100;
export const MAX_FULL_NAME_LENGTH = 255;
export const MAX_EMAIL_LENGTH = 255;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isAccessLevel(value: unknown): value is AccessLevel {
	return value === 'READ' || value === 'READ_WRITE';
}

export function isModuleAccessSelection(value: unknown): value is ModuleAccessSelection {
	return value === 'NONE' || value === 'READ' || value === 'READ_WRITE';
}

export function createDefaultModuleAccess(): ModuleAccessState {
	return { ...DEFAULT_USER_MODULE_ACCESS };
}

export function fromApiControllerAccess(
	map?: Record<string, AccessLevel> | null
): ModuleAccessState {
	const result: ModuleAccessState = {
		PERSON: 'NONE',
		RELATIONSHIP: 'NONE',
		TREE: 'NONE',
		PERSON_PII: 'NONE',
		PHOTO: 'NONE',
		ADDITIONAL_FIELD: 'NONE'
	};

	if (!map || typeof map !== 'object') {
		return result;
	}

	for (const mod of CONTROLLER_MODULES) {
		const level = map[mod];
		if (isAccessLevel(level)) {
			result[mod] = level;
		}
	}

	return result;
}

export function toApiControllerAccess(state: ModuleAccessState): ControllerAccessMap {
	const result: ControllerAccessMap = {};
	for (const mod of CONTROLLER_MODULES) {
		const level = state[mod];
		if (level === 'READ' || level === 'READ_WRITE') {
			result[mod] = level;
		}
	}
	return result;
}

export function areModuleAccessEqual(a: ModuleAccessState, b: ModuleAccessState): boolean {
	for (const mod of CONTROLLER_MODULES) {
		if (a[mod] !== b[mod]) {
			return false;
		}
	}
	return true;
}

export function parseModuleAccessFromFormData(formData: FormData): ModuleAccessState {
	const result: ModuleAccessState = {
		PERSON: 'NONE',
		RELATIONSHIP: 'NONE',
		TREE: 'NONE',
		PERSON_PII: 'NONE',
		PHOTO: 'NONE',
		ADDITIONAL_FIELD: 'NONE'
	};

	for (const mod of CONTROLLER_MODULES) {
		const raw = formData.get(`access_${mod}`);
		if (typeof raw === 'string' && isModuleAccessSelection(raw.trim())) {
			result[mod] = raw.trim() as ModuleAccessSelection;
		}
	}

	return result;
}
