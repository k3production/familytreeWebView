import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from '$app/state';
import AppHeaderTestHost from './AppHeaderTestHost.svelte';

afterEach(() => {
	cleanup();
	page.url = new URL('http://localhost/');
});

describe('AppHeader breadcrumbs', () => {
	it('renders /tree/[id] with a localized non-linkable Family Tree segment and Details leaf', () => {
		page.url = new URL('http://localhost/tree/1234567890abcdef1234567890abcdef');

		render(AppHeaderTestHost, { locale: 'en' });

		const nav = screen.getByRole('navigation', { name: /Breadcrumb/i });
		expect(within(nav).getByText('Family Tree')).toBeInTheDocument();
		expect(within(nav).queryByRole('link', { name: 'Family Tree' })).not.toBeInTheDocument();
		expect(within(nav).getByText('Details')).toHaveAttribute('aria-current', 'page');
	});

	it('localizes the /tree/[id] breadcrumb in Bahasa Indonesia', () => {
		page.url = new URL('http://localhost/tree/1234567890abcdef1234567890abcdef');

		render(AppHeaderTestHost, { locale: 'id' });

		const nav = screen.getByRole('navigation', { name: /Jejak Navigasi/i });
		expect(within(nav).getByText('Bagan Silsilah')).toBeInTheDocument();
		expect(within(nav).queryByRole('link', { name: 'Bagan Silsilah' })).not.toBeInTheDocument();
		expect(within(nav).getByText('Detail')).toHaveAttribute('aria-current', 'page');
	});
});
