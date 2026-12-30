import { cleanup, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NavigationProgressTestHost from './NavigationProgressTestHost.svelte';

describe('NavigationProgress', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it('stays hidden when idle', () => {
		render(NavigationProgressTestHost, { active: false });

		expect(screen.queryByTestId('navigation-progress-bar')).not.toBeInTheDocument();
		expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();
	});

	it('does not flicker for fast navigations shorter than the reveal delay', async () => {
		const { rerender } = render(NavigationProgressTestHost, { active: true });

		vi.advanceTimersByTime(100);
		flushSync();

		expect(screen.queryByTestId('navigation-progress-bar')).not.toBeInTheDocument();
		expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();

		await rerender({ active: false });
		vi.advanceTimersByTime(500);
		flushSync();

		expect(screen.queryByTestId('navigation-progress-bar')).not.toBeInTheDocument();
		expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();
	});

	it('shows the top progress bar after 150ms and the localized status pill after 300ms', async () => {
		const { rerender } = render(NavigationProgressTestHost, { active: true, locale: 'en' });

		vi.advanceTimersByTime(150);
		flushSync();

		expect(screen.getByTestId('navigation-progress-bar')).toBeInTheDocument();
		expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();

		vi.advanceTimersByTime(150);
		flushSync();

		const status = screen.getByRole('status');
		expect(status).toHaveTextContent('Loading page...');

		await rerender({ active: false, locale: 'en' });
		flushSync();

		expect(screen.queryByText('Loading page...')).not.toBeInTheDocument();
		expect(screen.getByTestId('navigation-progress-bar')).toBeInTheDocument();

		vi.advanceTimersByTime(220);
		flushSync();

		expect(screen.queryByTestId('navigation-progress-bar')).not.toBeInTheDocument();
	});

	it('renders the Indonesian loading message when locale is id', () => {
		render(NavigationProgressTestHost, { active: true, locale: 'id' });

		vi.advanceTimersByTime(300);
		flushSync();

		expect(screen.getByRole('status')).toHaveTextContent('Memuat halaman...');
	});
});
