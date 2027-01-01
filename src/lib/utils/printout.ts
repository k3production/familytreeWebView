export interface DownloadPersonPrintoutOptions {
	printoutPath: string;
	upDepth?: number;
	downDepth?: number;
	filename?: string;
	onUnauthorized?: () => void;
	fetchImpl?: typeof fetch;
}

export async function downloadPersonPrintout(
	options: DownloadPersonPrintoutOptions
): Promise<boolean> {
	const {
		printoutPath,
		upDepth,
		downDepth,
		filename = 'family-tree-printout.pdf',
		onUnauthorized,
		fetchImpl = fetch
	} = options;

	const params = new URLSearchParams({ download: 'true' });
	if (typeof upDepth === 'number' && Number.isFinite(upDepth)) {
		params.set('up', String(upDepth));
	}
	if (typeof downDepth === 'number' && Number.isFinite(downDepth)) {
		params.set('down', String(downDepth));
	}

	const response = await fetchImpl(`${printoutPath}?${params.toString()}`, {
		method: 'GET',
		headers: { Accept: 'application/pdf' }
	});

	if (response.status === 401) {
		onUnauthorized?.();
		return false;
	}

	if (!response.ok) {
		throw new Error(`Printout request failed with status ${response.status}`);
	}

	const blob = await response.blob();
	const blobUrl = URL.createObjectURL(blob);
	try {
		const link = document.createElement('a');
		link.href = blobUrl;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
	} finally {
		URL.revokeObjectURL(blobUrl);
	}

	return true;
}
