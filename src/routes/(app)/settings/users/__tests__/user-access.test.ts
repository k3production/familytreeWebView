import { describe, expect, it } from 'vitest';
import {
	areModuleAccessEqual,
	createDefaultModuleAccess,
	fromApiControllerAccess,
	parseModuleAccessFromFormData,
	toApiControllerAccess
} from '../user-access.js';

describe('user-access helpers', () => {
	it('defaults regular users to PERSON R/W, RELATIONSHIP R/W, TREE READ, and others NONE', () => {
		const defaults = createDefaultModuleAccess();

		expect(defaults).toEqual({
			PERSON: 'READ_WRITE',
			RELATIONSHIP: 'READ_WRITE',
			TREE: 'READ',
			PERSON_PII: 'NONE',
			PHOTO: 'NONE',
			ADDITIONAL_FIELD: 'NONE'
		});
	});

	it('serializes to API controllerAccess omitting NONE entries', () => {
		const apiMap = toApiControllerAccess(createDefaultModuleAccess());

		expect(apiMap).toEqual({
			PERSON: 'READ_WRITE',
			RELATIONSHIP: 'READ_WRITE',
			TREE: 'READ'
		});
		expect('PERSON_PII' in apiMap).toBe(false);
		expect('PHOTO' in apiMap).toBe(false);
		expect('ADDITIONAL_FIELD' in apiMap).toBe(false);
	});

	it('hydrates from API controllerAccess with NONE for omitted modules', () => {
		const hydrated = fromApiControllerAccess({ PERSON: 'READ', PHOTO: 'READ_WRITE' });

		expect(hydrated).toEqual({
			PERSON: 'READ',
			RELATIONSHIP: 'NONE',
			TREE: 'NONE',
			PERSON_PII: 'NONE',
			PHOTO: 'READ_WRITE',
			ADDITIONAL_FIELD: 'NONE'
		});
	});

	it('detects module access equality and differences', () => {
		const a = createDefaultModuleAccess();
		const b = createDefaultModuleAccess();
		expect(areModuleAccessEqual(a, b)).toBe(true);

		b.PHOTO = 'READ';
		expect(areModuleAccessEqual(a, b)).toBe(false);
	});

	it('parses module access selections from FormData safely', () => {
		const fd = new FormData();
		fd.set('access_PERSON', 'READ_WRITE');
		fd.set('access_TREE', 'READ');
		fd.set('access_PHOTO', 'INVALID');

		expect(parseModuleAccessFromFormData(fd)).toEqual({
			PERSON: 'READ_WRITE',
			RELATIONSHIP: 'NONE',
			TREE: 'READ',
			PERSON_PII: 'NONE',
			PHOTO: 'NONE',
			ADDITIONAL_FIELD: 'NONE'
		});
	});
});
