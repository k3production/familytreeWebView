import { cn } from '#lib/utils/cn.js';

export type ButtonVariant =
	'primary' | 'secondary' | 'outline-primary' | 'danger' | 'danger-outline' | 'ghost';

export type ButtonSize = 'md' | 'lg' | 'icon';

const BUTTON_BASE =
	'inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 font-semibold transition-colors enabled:cursor-pointer focus-visible:ring-4 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
	primary:
		'border-brand-primary bg-brand-primary text-white enabled:hover:bg-brand-primary-hover enabled:active:bg-brand-primary-active focus-visible:ring-brand-primary/35',
	secondary:
		'border-brand-border bg-brand-surface text-brand-ink enabled:hover:border-brand-ink focus-visible:ring-brand-primary/25',
	'outline-primary':
		'border-brand-primary bg-brand-card text-brand-primary enabled:hover:bg-brand-primary enabled:hover:text-white focus-visible:ring-brand-primary/25',
	danger:
		'border-brand-error-border bg-brand-error-border text-white enabled:hover:bg-brand-error-ink focus-visible:ring-brand-error-border/35',
	'danger-outline':
		'border-brand-error-border bg-brand-card text-brand-error-ink enabled:hover:bg-brand-error-bg focus-visible:ring-brand-error-border/25',
	ghost:
		'border-transparent bg-transparent text-brand-primary enabled:hover:bg-brand-surface focus-visible:ring-brand-primary/25'
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
	md: 'px-3 py-2 text-base sm:px-4',
	lg: 'px-4 py-3 text-lg sm:px-6',
	icon: 'p-0 text-base'
};

export function buttonClasses(
	options: {
		variant?: ButtonVariant;
		size?: ButtonSize;
		fullWidth?: boolean;
		class?: string;
	} = {}
): string {
	const { variant = 'primary', size = 'md', fullWidth = false, class: className } = options;
	return cn(
		BUTTON_BASE,
		BUTTON_VARIANTS[variant],
		BUTTON_SIZES[size],
		fullWidth && 'w-full',
		className
	);
}

const LINK_BUTTON_VARIANTS: Record<ButtonVariant, string> = {
	primary:
		'border-brand-primary bg-brand-primary text-white hover:bg-brand-primary-hover active:bg-brand-primary-active focus-visible:ring-brand-primary/35',
	secondary:
		'border-brand-border bg-brand-surface text-brand-ink hover:border-brand-ink focus-visible:ring-brand-primary/25',
	'outline-primary':
		'border-brand-primary bg-brand-card text-brand-primary hover:bg-brand-surface focus-visible:ring-brand-primary/25',
	danger:
		'border-brand-error-border bg-brand-error-border text-white hover:bg-brand-error-ink focus-visible:ring-brand-error-border/35',
	'danger-outline':
		'border-brand-error-border bg-brand-card text-brand-error-ink hover:bg-brand-error-bg focus-visible:ring-brand-error-border/25',
	ghost:
		'border-transparent bg-transparent text-brand-primary hover:bg-brand-surface focus-visible:ring-brand-primary/25'
};

export function linkButtonClasses(
	options: {
		variant?: ButtonVariant;
		size?: ButtonSize;
		fullWidth?: boolean;
		class?: string;
	} = {}
): string {
	const { variant = 'primary', size = 'md', fullWidth = false, class: className } = options;
	return cn(
		'inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl border-2 font-semibold transition-colors focus-visible:ring-4 focus-visible:outline-hidden motion-reduce:transition-none',
		LINK_BUTTON_VARIANTS[variant],
		BUTTON_SIZES[size],
		fullWidth && 'w-full',
		className
	);
}

export function inputClasses(className?: string): string {
	return cn(
		'min-h-12 w-full rounded-xl border-2 border-brand-border bg-brand-card px-4 py-2.5 text-base text-brand-ink placeholder:text-brand-muted/70 focus-visible:border-brand-primary focus-visible:ring-4 focus-visible:ring-brand-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:bg-brand-surface disabled:text-brand-muted disabled:opacity-60',
		className
	);
}
