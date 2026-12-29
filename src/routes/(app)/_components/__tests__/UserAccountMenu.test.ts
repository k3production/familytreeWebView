import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import UserAccountMenuTestHost from './UserAccountMenuTestHost.svelte';

afterEach(() => {
	cleanup();
});

describe('UserAccountMenu', () => {
	it('shows person icon and username on trigger and keeps menu hidden until clicked', async () => {
		render(UserAccountMenuTestHost, { username: 'budi.santoso' });

		const trigger = screen.getByRole('button', { name: /Logged in as budi\.santoso/i });
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
		expect(trigger.querySelector('.bi-person-circle')).not.toBeNull();
		expect(screen.queryByRole('region', { name: /Account menu/i })).not.toBeInTheDocument();

		await fireEvent.click(trigger);

		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		const panel = screen.getByRole('region', { name: /Account menu/i });
		expect(panel).toBeInTheDocument();
		expect(screen.getByRole('group', { name: /Text size/i })).toBeInTheDocument();
		expect(screen.getByRole('group', { name: /Language/i })).toBeInTheDocument();

		const logoutButton = screen.getByRole('button', { name: /Logout/i });
		expect(logoutButton.closest('form')).toHaveAttribute('action', '/logout');
		expect(logoutButton.closest('form')).toHaveAttribute('method', 'POST');
	});

	it('closes when clicking outside the menu', async () => {
		render(UserAccountMenuTestHost);

		const trigger = screen.getByRole('button', { name: /Logged in as budi\.santoso/i });
		await fireEvent.click(trigger);
		expect(screen.getByRole('region', { name: /Account menu/i })).toBeInTheDocument();

		const outsideButton = screen.getByRole('button', { name: /Outside target/i });
		await fireEvent.pointerDown(outsideButton);

		expect(screen.queryByRole('region', { name: /Account menu/i })).not.toBeInTheDocument();
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	it('closes when focus moves to another element on the screen', async () => {
		render(UserAccountMenuTestHost);

		const trigger = screen.getByRole('button', { name: /Logged in as budi\.santoso/i });
		await fireEvent.click(trigger);
		expect(screen.getByRole('region', { name: /Account menu/i })).toBeInTheDocument();

		const outsideButton = screen.getByRole('button', { name: /Outside target/i });
		await fireEvent.focusIn(outsideButton);

		expect(screen.queryByRole('region', { name: /Account menu/i })).not.toBeInTheDocument();
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	it('closes on Escape and stays open while changing text size or language inside the menu', async () => {
		render(UserAccountMenuTestHost);

		const trigger = screen.getByRole('button', { name: /Logged in as budi\.santoso/i });
		await fireEvent.click(trigger);

		const largeTextButton = screen.getByRole('button', { name: /Set text size to Large/i });
		await fireEvent.click(largeTextButton);
		expect(largeTextButton).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('region', { name: /Account menu/i })).toBeInTheDocument();

		const indonesianButton = screen.getByRole('button', {
			name: /Switch language to Bahasa Indonesia/i
		});
		await fireEvent.click(indonesianButton);
		expect(indonesianButton).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('region', { name: /Menu akun/i })).toBeInTheDocument();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(screen.queryByRole('region', { name: /Menu akun/i })).not.toBeInTheDocument();
	});
});
