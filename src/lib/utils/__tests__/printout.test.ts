import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadPersonPrintout } from '../printout.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('downloadPersonPrintout', () => {
	it('downloads PDF blob with optional up/down depth params and revokes object URL', async () => {
		const fetchImpl = vi
			.fn<typeof fetch>()
			.mockResolvedValue(
				new Response(new Blob(['%PDF-1.4'], { type: 'application/pdf' }), { status: 200 })
			);
		const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf');
		const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
		const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		const ok = await downloadPersonPrintout({
			printoutPath: '/people/tok_123/printout',
			upDepth: 4,
			downDepth: 6,
			fetchImpl
		});

		expect(ok).toBe(true);
		expect(fetchImpl).toHaveBeenCalledWith(
			'/people/tok_123/printout?download=true&up=4&down=6',
			expect.objectContaining({
				method: 'GET',
				headers: { Accept: 'application/pdf' }
			})
		);
		expect(createObjectURL).toHaveBeenCalledTimes(1);
		expect(clickSpy).toHaveBeenCalledTimes(1);
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf');
	});

	it('invokes onUnauthorized and returns false on 401 response', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 }));
		const onUnauthorized = vi.fn();

		const ok = await downloadPersonPrintout({
			printoutPath: '/people/tok_123/printout',
			onUnauthorized,
			fetchImpl
		});

		expect(ok).toBe(false);
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
	});

	it('throws on non-OK HTTP status', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 500 }));

		await expect(
			downloadPersonPrintout({
				printoutPath: '/people/tok_123/printout',
				fetchImpl
			})
		).rejects.toThrow('Printout request failed with status 500');
	});
});
