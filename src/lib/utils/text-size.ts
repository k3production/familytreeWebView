export type TextSize = 'normal' | 'large' | 'xlarge';

export const DEFAULT_TEXT_SIZE: TextSize = 'normal';
export const TEXT_SIZE_COOKIE = 'text_size';

export function isTextSize(value: unknown): value is TextSize {
	return value === 'normal' || value === 'large' || value === 'xlarge';
}
