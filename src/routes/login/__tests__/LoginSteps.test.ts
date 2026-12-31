import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import LoginStepsTestHost from './LoginStepsTestHost.svelte';

afterEach(() => {
	cleanup();
});

describe('Login steps', () => {
	it('preserves typed username and password when toggling show password in LoginForm', async () => {
		render(LoginStepsTestHost, { mode: 'login' });

		const usernameInput = screen.getByLabelText<HTMLInputElement>(/Username/i);
		const passwordInput = screen.getByLabelText<HTMLInputElement>(/^Password$/i);

		await fireEvent.input(usernameInput, { target: { value: 'budi.user' } });
		await fireEvent.input(passwordInput, { target: { value: 'Secret123!' } });

		expect(usernameInput.value).toBe('budi.user');
		expect(passwordInput.type).toBe('password');

		await fireEvent.click(screen.getByRole('button', { name: /Show/i }));

		expect(passwordInput.type).toBe('text');
		expect(passwordInput.value).toBe('Secret123!');
		expect(usernameInput.value).toBe('budi.user');
	});

	it('enables ChangePasswordForm submit only when new password is valid, different, and matches', async () => {
		render(LoginStepsTestHost, {
			mode: 'change-password',
			pendingPassword: { username: 'budi.user' }
		});

		const submitBtn = screen.getByRole('button', { name: /Update Password & Continue/i });
		expect(submitBtn).toBeDisabled();

		await fireEvent.input(screen.getByLabelText(/Temporary \/ Current Password/i), {
			target: { value: 'TempPass1!' }
		});
		await fireEvent.input(screen.getByLabelText(/^New Password/i), {
			target: { value: 'short' }
		});
		await fireEvent.input(screen.getByLabelText(/Confirm New Password/i), {
			target: { value: 'short' }
		});
		expect(submitBtn).toBeDisabled();

		await fireEvent.input(screen.getByLabelText(/^New Password/i), {
			target: { value: 'NewSecurePass2!' }
		});
		await fireEvent.input(screen.getByLabelText(/Confirm New Password/i), {
			target: { value: 'NewSecurePass2!' }
		});
		expect(submitBtn).toBeEnabled();
	});

	it('shows Global Administration option for global admins even with one family', () => {
		render(LoginStepsTestHost, {
			mode: 'select-family',
			pendingFamily: {
				username: 'admin',
				isGlobalAdmin: true,
				families: [{ id: 1, name: 'Santoso Family' }]
			}
		});

		const globalRadio = screen.getByRole('radio', { name: /Global Administration/i });
		expect(globalRadio).toBeChecked();
		expect(screen.getByRole('radio', { name: /Santoso Family/i })).toBeInTheDocument();
	});

	it('does not show Global Administration option for regular multi-family users', () => {
		render(LoginStepsTestHost, {
			mode: 'select-family',
			pendingFamily: {
				username: 'siti.user',
				isGlobalAdmin: false,
				families: [
					{ id: 1, name: 'Santoso Family', role: 'USER' },
					{ id: 2, name: 'Wijaya Family', role: 'FAMILY_ADMIN' }
				]
			}
		});

		expect(screen.queryByRole('radio', { name: /Global Administration/i })).not.toBeInTheDocument();
		expect(screen.getByRole('radio', { name: /Santoso Family/i })).toBeChecked();
	});
});
