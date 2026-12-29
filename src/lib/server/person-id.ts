import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { dev } from '$app/env';
import { PERSON_ID_SECRET } from '$app/env/private';

const IV_BYTES = 12;
const PAYLOAD_BYTES = 8;
const AUTH_TAG_BYTES = 16;
const TOTAL_BYTES = IV_BYTES + PAYLOAD_BYTES + AUTH_TAG_BYTES;

/** Base64url length of 36 bytes without padding. */
export const PERSON_TOKEN_LENGTH = 48;
export const PERSON_TOKEN_PATTERN = /^[A-Za-z0-9_-]{48}$/;

const DEV_FALLBACK_SECRET = 'k3-family-tree-dev-person-id-secret-do-not-use-in-prod';

interface DerivedSubkeys {
	encKey: Buffer;
	ivKey: Buffer;
}

let cachedDefaultSecret: string | null = null;
let cachedDefaultSubkeys: DerivedSubkeys | null = null;
let ephemeralProdSubkeys: DerivedSubkeys | null = null;
let warnedMissingSecret = false;

function deriveSubkeysFromMaster(masterKey: Buffer): DerivedSubkeys {
	const encKey = createHmac('sha256', masterKey).update('person-id:enc:v1').digest();
	const ivKey = createHmac('sha256', masterKey).update('person-id:iv:v1').digest();
	return { encKey, ivKey };
}

function resolveSubkeys(secretOverride?: string): DerivedSubkeys {
	if (secretOverride !== undefined) {
		const trimmed = secretOverride.trim();
		if (trimmed.length > 0) {
			const masterKey = createHash('sha256').update(trimmed, 'utf8').digest();
			return deriveSubkeysFromMaster(masterKey);
		}
	}

	const configured = (PERSON_ID_SECRET ?? '').trim();
	if (configured.length > 0) {
		if (cachedDefaultSubkeys && cachedDefaultSecret === configured) {
			return cachedDefaultSubkeys;
		}
		const masterKey = createHash('sha256').update(configured, 'utf8').digest();
		cachedDefaultSecret = configured;
		cachedDefaultSubkeys = deriveSubkeysFromMaster(masterKey);
		return cachedDefaultSubkeys;
	}

	if (dev) {
		if (cachedDefaultSubkeys && cachedDefaultSecret === DEV_FALLBACK_SECRET) {
			return cachedDefaultSubkeys;
		}
		const masterKey = createHash('sha256').update(DEV_FALLBACK_SECRET, 'utf8').digest();
		cachedDefaultSecret = DEV_FALLBACK_SECRET;
		cachedDefaultSubkeys = deriveSubkeysFromMaster(masterKey);
		return cachedDefaultSubkeys;
	}

	if (!ephemeralProdSubkeys) {
		ephemeralProdSubkeys = deriveSubkeysFromMaster(randomBytes(32));
		if (!warnedMissingSecret) {
			warnedMissingSecret = true;
			console.warn(
				'[person-id] PERSON_ID_SECRET is not set in production; using an ephemeral per-process key. Person detail URLs will change after server restarts.'
			);
		}
	}

	return ephemeralProdSubkeys;
}

function formatFamilyScope(familyId: number | null | undefined): string {
	return typeof familyId === 'number' && Number.isSafeInteger(familyId) && familyId > 0
		? String(familyId)
		: '0';
}

/**
 * Encrypts and authenticates a positive integer person ID into a fixed-length,
 * URL-safe opaque token bound to the active family scope.
 *
 * Deterministic for a given `(personId, familyId, secret)` so URLs remain
 * bookmarkable while being cryptographically unguessable and tamper-evident.
 */
export function encodePersonId(
	personId: number,
	familyId: number | null | undefined,
	secretOverride?: string
): string {
	if (!Number.isSafeInteger(personId) || personId <= 0) {
		throw new RangeError('personId must be a positive safe integer.');
	}

	const scope = formatFamilyScope(familyId);
	const { encKey, ivKey } = resolveSubkeys(secretOverride);

	const aad = Buffer.from(`person:${scope}`, 'utf8');
	const iv = createHmac('sha256', ivKey)
		.update(`person:${scope}:${personId}`)
		.digest()
		.subarray(0, IV_BYTES);

	const plaintext = Buffer.alloc(PAYLOAD_BYTES);
	plaintext.writeBigUInt64BE(BigInt(personId), 0);

	const cipher = createCipheriv('aes-256-gcm', encKey, iv);
	cipher.setAAD(aad);
	const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
	const authTag = cipher.getAuthTag();

	return Buffer.concat([iv, ciphertext, authTag]).toString('base64url');
}

/**
 * Verifies and decrypts an opaque person URL token for the active family scope.
 * Returns `null` for raw numeric IDs, malformed strings, tampered tokens, or
 * tokens issued for a different family.
 */
export function decodePersonId(
	token: string | undefined,
	familyId: number | null | undefined,
	secretOverride?: string
): number | null {
	if (typeof token !== 'string' || !PERSON_TOKEN_PATTERN.test(token)) {
		return null;
	}

	const raw = Buffer.from(token, 'base64url');
	if (raw.length !== TOTAL_BYTES) {
		return null;
	}

	const iv = raw.subarray(0, IV_BYTES);
	const ciphertext = raw.subarray(IV_BYTES, IV_BYTES + PAYLOAD_BYTES);
	const authTag = raw.subarray(IV_BYTES + PAYLOAD_BYTES, TOTAL_BYTES);

	const scope = formatFamilyScope(familyId);
	const { encKey } = resolveSubkeys(secretOverride);
	const aad = Buffer.from(`person:${scope}`, 'utf8');

	try {
		const decipher = createDecipheriv('aes-256-gcm', encKey, iv);
		decipher.setAAD(aad);
		decipher.setAuthTag(authTag);
		const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		if (plaintext.length !== PAYLOAD_BYTES) {
			return null;
		}
		const idBigInt = plaintext.readBigUInt64BE(0);
		if (idBigInt <= 0n || idBigInt > BigInt(Number.MAX_SAFE_INTEGER)) {
			return null;
		}
		return Number(idBigInt);
	} catch {
		return null;
	}
}
