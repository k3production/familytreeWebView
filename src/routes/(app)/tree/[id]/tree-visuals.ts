import type { TranslationKey } from '#lib/i18n/messages.js';

export const GENERATION_PALETTE_SIZE = 7;

export function generationSlotIndex(offset: number): number {
	const mod = offset % GENERATION_PALETTE_SIZE;
	return mod < 0 ? mod + GENERATION_PALETTE_SIZE : mod;
}

export function generationColorVar(offset: number): string {
	return `var(--color-gen-${generationSlotIndex(offset)})`;
}

export function generationPatternClass(offset: number): string {
	return `tree-gen-pattern-${generationSlotIndex(offset)}`;
}

export function partnershipKey(personAId: string, personBId: string): string {
	return personAId < personBId ? `${personAId}::${personBId}` : `${personBId}::${personAId}`;
}

export function formatGenerationLabel(offset: number, t: (key: TranslationKey) => string): string {
	if (offset === 0) return t('tree.gen.root');
	if (offset === -1) return t('tree.gen.parents');
	if (offset === -2) return t('tree.gen.grandparents');
	if (offset < -2) return `${t('tree.gen.ancestors')} (${offset})`;
	if (offset === 1) return t('tree.gen.children');
	if (offset === 2) return t('tree.gen.grandchildren');
	return `${t('tree.gen.descendants')} (+${offset})`;
}
