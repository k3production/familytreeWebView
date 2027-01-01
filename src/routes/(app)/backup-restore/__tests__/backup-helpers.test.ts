import { describe, expect, it } from 'vitest';
import {
	computeJobProgressPercent,
	formatBytes,
	hasZipMagicBytes,
	isTerminalJobStatus,
	isValidBackupJobId,
	isValidZipFilename,
	normalizeBackupCounts,
	sanitizeDownloadFilename
} from '../backup-helpers.js';

describe('backup-helpers', () => {
	it('validates backup job IDs safely', () => {
		expect(isValidBackupJobId('a1b2c3d4-e5f6-7890-abcd-ef1234567890')).toBe(true);
		expect(isValidBackupJobId('job_123')).toBe(true);
		expect(isValidBackupJobId('')).toBe(false);
		expect(isValidBackupJobId('../etc/passwd')).toBe(false);
		expect(isValidBackupJobId('job/123')).toBe(false);
		expect(isValidBackupJobId(undefined)).toBe(false);
	});

	it('validates ZIP filenames and magic bytes', () => {
		expect(isValidZipFilename('familytree-backup-2027.zip')).toBe(true);
		expect(isValidZipFilename('ARCHIVE.ZIP')).toBe(true);
		expect(isValidZipFilename('backup.tar.gz')).toBe(false);

		expect(hasZipMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
		expect(hasZipMagicBytes(new Uint8Array([0x50, 0x4b, 0x05, 0x06]))).toBe(true);
		expect(hasZipMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(false);
		expect(hasZipMagicBytes(new Uint8Array([0x50, 0x4b]))).toBe(false);
	});

	it('sanitizes Content-Disposition download filenames', () => {
		expect(
			sanitizeDownloadFilename(
				'attachment; filename="familytree-family-1-20270101.zip"',
				'fallback.zip'
			)
		).toBe('familytree-family-1-20270101.zip');
		expect(sanitizeDownloadFilename('attachment; filename="../../evil.zip"', 'fallback.zip')).toBe(
			'evil.zip'
		);
		expect(sanitizeDownloadFilename('attachment; filename="not-a-zip.exe"', 'fallback.zip')).toBe(
			'fallback.zip'
		);
		expect(sanitizeDownloadFilename(null, 'fallback.zip')).toBe('fallback.zip');
	});

	it('computes progress percentages for async restore statuses', () => {
		expect(computeJobProgressPercent('QUEUED', 0, 0)).toBe(5);
		expect(computeJobProgressPercent('VALIDATING', 0, 0)).toBe(15);
		expect(computeJobProgressPercent('RESTORING', 0, 0)).toBe(50);
		expect(computeJobProgressPercent('RESTORING', 50, 100)).toBe(60);
		expect(computeJobProgressPercent('RESTORING', 100, 100)).toBe(99);
		expect(computeJobProgressPercent('COMPLETED', 100, 100)).toBe(100);
		expect(computeJobProgressPercent('FAILED', 20, 100)).toBe(0);
	});

	it('identifies terminal job statuses', () => {
		expect(isTerminalJobStatus('QUEUED')).toBe(false);
		expect(isTerminalJobStatus('VALIDATING')).toBe(false);
		expect(isTerminalJobStatus('RESTORING')).toBe(false);
		expect(isTerminalJobStatus('COMPLETED')).toBe(true);
		expect(isTerminalJobStatus('FAILED')).toBe(true);
	});

	it('normalizes missing or invalid backup counts to non-negative integers', () => {
		const counts = normalizeBackupCounts({ persons: 12, personPhotos: -3, families: 2.9 });
		expect(counts.persons).toBe(12);
		expect(counts.personPhotos).toBe(0);
		expect(counts.families).toBe(2);
		expect(counts.users).toBe(0);
	});

	it('formats byte sizes cleanly', () => {
		expect(formatBytes(512)).toBe('512 B');
		expect(formatBytes(2048)).toBe('2.0 KB');
		expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
	});
});
