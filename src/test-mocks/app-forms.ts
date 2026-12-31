export function enhance(): { destroy: () => void } {
	return { destroy: () => {} };
}
