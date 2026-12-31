import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ImportConfirmModalTestHost from './ImportConfirmModalTestHost.svelte';

afterEach(() => {
	cleanup();
});

describe('ImportConfirmModal', () => {
	it('displays all reset, preservation, backup, and rollback notices and fires confirm/cancel', async () => {
		const oncancel = vi.fn();
		const onconfirm = vi.fn();

		render(ImportConfirmModalTestHost, {
			open: true,
			oncancel,
			onconfirm
		});

		const dialog = screen.getByRole('alertdialog');
		expect(dialog).toBeInTheDocument();

		expect(screen.getByText(/back up your current data first/i)).toBeInTheDocument();
		expect(
			screen.getByText(/person data and photos, relationships, additional field values/i)
		).toBeInTheDocument();
		expect(screen.getByText(/Global additional field definitions will stay/i)).toBeInTheDocument();
		expect(
			screen.getByText(/Users and their permissions will be kept.*relinked.*manually/i)
		).toBeInTheDocument();
		expect(
			screen.getByText(/automatically revert the reset so all existing data remains intact/i)
		).toBeInTheDocument();

		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(oncancel).toHaveBeenCalledTimes(1);

		await fireEvent.click(screen.getByRole('button', { name: /Reset & Import/i }));
		expect(onconfirm).toHaveBeenCalledTimes(1);
	});

	it('does not render when closed', () => {
		render(ImportConfirmModalTestHost, {
			open: false,
			oncancel: vi.fn(),
			onconfirm: vi.fn()
		});

		expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
	});
});
