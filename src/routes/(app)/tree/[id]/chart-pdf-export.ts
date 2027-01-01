import type { jsPDF } from 'jspdf';
import type { FanChartLayout, FanWedge } from './fan-chart-layout.js';
import { generationSlotIndex } from './tree-visuals.js';

export interface ChartPdfCard {
	id: string;
	x: number;
	y: number;
	width: number;
	height: number;
	fullName: string;
	sex: 'M' | 'F' | null;
	generationOffset: number;
	isDeceased: boolean;
	isRoot: boolean;
	isFocused: boolean;
	isEmpty: boolean;
	isDuplicate: boolean;
	collapsedDescendantCount: number;
}

export interface ChartPdfLink {
	pathD: string;
	isExSpouse: boolean;
}

export interface ChartPdfSnapshot {
	cards: ChartPdfCard[];
	links: ChartPdfLink[];
}

export interface ChartPdfMeta {
	title: string;
	subtitle?: string;
	focusPersonId?: string | null;
	filename?: string;
}

export interface ChartBounds {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

type RgbTuple = [number, number, number];

const GENERATION_RGB: readonly RgbTuple[] = [
	[0, 114, 178], // --color-gen-0 #0072b2
	[230, 159, 0], // --color-gen-1 #e69f00
	[0, 158, 115], // --color-gen-2 #009e73
	[204, 121, 167], // --color-gen-3 #cc79a7
	[213, 94, 0], // --color-gen-4 #d55e00
	[86, 180, 233], // --color-gen-5 #56b4e9
	[51, 34, 136] // --color-gen-6 #332288
];

const COLOR_BRAND_PRIMARY: RgbTuple = [20, 83, 45];
const COLOR_BRAND_INK: RgbTuple = [15, 23, 42];
const COLOR_BRAND_MUTED: RgbTuple = [51, 65, 85];
const COLOR_BRAND_BORDER: RgbTuple = [203, 213, 225];
const COLOR_LINK_DEFAULT: RgbTuple = [100, 116, 139];
const COLOR_LINK_EX_SPOUSE: RgbTuple = [185, 28, 28];
const COLOR_MALE_BG: RgbTuple = [239, 246, 255];
const COLOR_MALE_BORDER: RgbTuple = [37, 99, 235];
const COLOR_FEMALE_BG: RgbTuple = [253, 242, 248];
const COLOR_FEMALE_BORDER: RgbTuple = [219, 39, 119];
const COLOR_WHITE: RgbTuple = [255, 255, 255];

const DEFAULT_CHART_PDF_FILENAME = 'family-tree-chart.pdf';
const PDF_HEADER_PT = 54;
const PDF_PADDING_PT = 36;
const MIN_LANDSCAPE_WIDTH_PT = 842; // A4 landscape width
const MIN_LANDSCAPE_HEIGHT_PT = 595; // A4 landscape height
const PX_TO_PT = 0.75;

function generationRgb(offset: number): RgbTuple {
	return GENERATION_RGB[generationSlotIndex(offset)] ?? GENERATION_RGB[0];
}

function tintRgb(rgb: RgbTuple, alpha: number): RgbTuple {
	return [
		Math.round(255 * (1 - alpha) + rgb[0] * alpha),
		Math.round(255 * (1 - alpha) + rgb[1] * alpha),
		Math.round(255 * (1 - alpha) + rgb[2] * alpha)
	];
}

/**
 * Parses an SVG path string containing M/L/H/V/C/Z commands into polylines of [x, y] points.
 * Cubic Bezier segments are sampled cleanly so vector PDF connectors stay smooth.
 */
export function parseSvgPathSegments(d: string): Array<Array<[number, number]>> {
	const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
	if (!tokens || tokens.length === 0) return [];

	const segments: Array<Array<[number, number]>> = [];
	let current: Array<[number, number]> = [];
	let cmd = '';
	let i = 0;
	let cx = 0;
	let cy = 0;
	let startX = 0;
	let startY = 0;

	const nextNum = (): number => {
		const raw = tokens[i++];
		return raw !== undefined ? Number(raw) : 0;
	};

	const flush = (): void => {
		if (current.length > 1) {
			segments.push(current);
		}
		current = [];
	};

	while (i < tokens.length) {
		const token = tokens[i];
		if (/^[a-zA-Z]$/.test(token)) {
			cmd = token;
			i++;
		}

		if (cmd === 'M' || cmd === 'm') {
			flush();
			const x = nextNum();
			const y = nextNum();
			cx = cmd === 'm' ? cx + x : x;
			cy = cmd === 'm' ? cy + y : y;
			startX = cx;
			startY = cy;
			current.push([cx, cy]);
			cmd = cmd === 'm' ? 'l' : 'L';
		} else if (cmd === 'L' || cmd === 'l') {
			const x = nextNum();
			const y = nextNum();
			cx = cmd === 'l' ? cx + x : x;
			cy = cmd === 'l' ? cy + y : y;
			current.push([cx, cy]);
		} else if (cmd === 'H' || cmd === 'h') {
			const x = nextNum();
			cx = cmd === 'h' ? cx + x : x;
			current.push([cx, cy]);
		} else if (cmd === 'V' || cmd === 'v') {
			const y = nextNum();
			cy = cmd === 'v' ? cy + y : y;
			current.push([cx, cy]);
		} else if (cmd === 'C' || cmd === 'c') {
			const isRel = cmd === 'c';
			const x1 = nextNum() + (isRel ? cx : 0);
			const y1 = nextNum() + (isRel ? cy : 0);
			const x2 = nextNum() + (isRel ? cx : 0);
			const y2 = nextNum() + (isRel ? cy : 0);
			const x = nextNum() + (isRel ? cx : 0);
			const y = nextNum() + (isRel ? cy : 0);
			const steps = 10;
			for (let s = 1; s <= steps; s++) {
				const t = s / steps;
				const mt = 1 - t;
				const px = mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x;
				const py = mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y;
				current.push([px, py]);
			}
			cx = x;
			cy = y;
		} else if (cmd === 'Z' || cmd === 'z') {
			current.push([startX, startY]);
			cx = startX;
			cy = startY;
			flush();
			cmd = '';
		} else {
			// Skip unrecognized command parameter safely
			i++;
		}
	}

	flush();
	return segments;
}

export function computeChartBounds(snapshot: ChartPdfSnapshot): ChartBounds {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;

	for (const card of snapshot.cards) {
		const halfW = card.width / 2;
		const halfH = card.height / 2;
		if (card.x - halfW < minX) minX = card.x - halfW;
		if (card.x + halfW > maxX) maxX = card.x + halfW;
		if (card.y - halfH < minY) minY = card.y - halfH;
		if (card.y + halfH > maxY) maxY = card.y + halfH;
	}

	for (const link of snapshot.links) {
		for (const poly of parseSvgPathSegments(link.pathD)) {
			for (const [x, y] of poly) {
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
	}

	if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
		return { minX: -120, minY: -60, maxX: 120, maxY: 60 };
	}

	return { minX, minY, maxX, maxY };
}

function drawPdfHeader(doc: jsPDF, title: string, subtitle?: string): void {
	doc.setTextColor(...COLOR_BRAND_INK);
	doc.setFont('helvetica', 'bold');
	doc.setFontSize(16);
	doc.text(title, PDF_PADDING_PT, 28);

	if (subtitle) {
		doc.setTextColor(...COLOR_BRAND_MUTED);
		doc.setFont('helvetica', 'normal');
		doc.setFontSize(11);
		doc.text(subtitle, PDF_PADDING_PT, 44);
	}

	const pageWidth = doc.internal.pageSize.getWidth();
	doc.setDrawColor(...COLOR_BRAND_BORDER);
	doc.setLineWidth(0.75);
	doc.line(PDF_PADDING_PT, PDF_HEADER_PT, pageWidth - PDF_PADDING_PT, PDF_HEADER_PT);
}

function drawChartCard(
	doc: jsPDF,
	card: ChartPdfCard,
	toPdfX: (x: number) => number,
	toPdfY: (y: number) => number,
	scale: number
): void {
	const w = card.width * scale;
	const h = card.height * scale;
	const left = toPdfX(card.x) - w / 2;
	const top = toPdfY(card.y) - h / 2;

	const bg = card.isEmpty
		? COLOR_WHITE
		: card.sex === 'M'
			? COLOR_MALE_BG
			: card.sex === 'F'
				? COLOR_FEMALE_BG
				: COLOR_WHITE;

	const baseBorder = card.isEmpty
		? COLOR_LINK_DEFAULT
		: card.sex === 'M'
			? COLOR_MALE_BORDER
			: card.sex === 'F'
				? COLOR_FEMALE_BORDER
				: COLOR_BRAND_MUTED;

	const borderColor = card.isRoot || card.isFocused ? COLOR_BRAND_PRIMARY : baseBorder;
	const radius = card.sex === 'M' ? 2 * scale : card.sex === 'F' ? 11 * scale : 6 * scale;

	doc.setFillColor(...bg);
	doc.setDrawColor(...borderColor);
	doc.setLineWidth((card.isRoot || card.isFocused ? 2.4 : 1.4) * scale);

	if (card.isEmpty || (card.isFocused && !card.isRoot)) {
		doc.setLineDashPattern([4 * scale, 3 * scale], 0);
	} else {
		doc.setLineDashPattern([], 0);
	}

	doc.roundedRect(left, top, w, h, radius, radius, 'FD');
	doc.setLineDashPattern([], 0);

	// Top generation color band
	if (!card.isEmpty) {
		const bandH = 6 * scale;
		const genColor = generationRgb(card.generationOffset);
		doc.setFillColor(...genColor);
		doc.rect(left + 1.5 * scale, top + 1.2 * scale, w - 3 * scale, bandH, 'F');
	}

	// Name text
	const displayName = card.isEmpty ? '?' : `${card.fullName}${card.isDeceased ? ' †' : ''}`;
	const fontSize = Math.max(8, 11.5 * scale);
	doc.setFont('helvetica', 'bold');
	doc.setFontSize(fontSize);
	doc.setTextColor(...COLOR_BRAND_INK);

	const maxTextW = Math.max(20, w - 16 * scale);
	const lines = doc.splitTextToSize(displayName, maxTextW) as string[];
	const lineHeight = fontSize * 1.2;
	const contentTop = top + 10 * scale;
	const contentHeight = h - 14 * scale;
	const blockHeight = lines.length * lineHeight;
	const startY = contentTop + (contentHeight - blockHeight) / 2 + fontSize * 0.78;

	lines.forEach((line, idx) => {
		doc.text(line, left + w / 2, startY + idx * lineHeight, { align: 'center' });
	});

	// Collapsed branch count badge (+N)
	if (card.collapsedDescendantCount > 0) {
		const badgeText = `+${card.collapsedDescendantCount}`;
		const badgeFontSize = Math.max(7, 9 * scale);
		doc.setFont('helvetica', 'bold');
		doc.setFontSize(badgeFontSize);
		const badgeW = Math.max(22 * scale, doc.getTextWidth(badgeText) + 8 * scale);
		const badgeH = 14 * scale;
		const badgeX = left + w / 2 - badgeW / 2;
		const badgeY = top + h - badgeH / 2;

		doc.setFillColor(...COLOR_BRAND_PRIMARY);
		doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 6 * scale, 6 * scale, 'F');
		doc.setTextColor(...COLOR_WHITE);
		doc.text(badgeText, badgeX + badgeW / 2, badgeY + badgeH * 0.72, { align: 'center' });
	}
}

export async function exportFamilyChartToPdf(
	snapshot: ChartPdfSnapshot,
	meta: ChartPdfMeta
): Promise<void> {
	const { jsPDF: JsPDF } = await import('jspdf');
	const bounds = computeChartBounds(snapshot);
	const contentW = Math.max(bounds.maxX - bounds.minX, 240);
	const contentH = Math.max(bounds.maxY - bounds.minY, 140);

	const scale = PX_TO_PT;
	const pageW = Math.max(MIN_LANDSCAPE_WIDTH_PT, contentW * scale + PDF_PADDING_PT * 2);
	const pageH = Math.max(
		MIN_LANDSCAPE_HEIGHT_PT,
		contentH * scale + PDF_HEADER_PT + PDF_PADDING_PT * 2
	);
	const orientation = pageW >= pageH ? 'landscape' : 'portrait';

	const doc = new JsPDF({
		orientation,
		unit: 'pt',
		format: [pageW, pageH]
	});

	doc.setFillColor(...COLOR_WHITE);
	doc.rect(0, 0, pageW, pageH, 'F');
	drawPdfHeader(doc, meta.title, meta.subtitle);

	const availW = pageW - PDF_PADDING_PT * 2;
	const availH = pageH - PDF_HEADER_PT - PDF_PADDING_PT * 2;
	const offsetX = PDF_PADDING_PT + (availW - contentW * scale) / 2 - bounds.minX * scale;
	const offsetY =
		PDF_HEADER_PT + PDF_PADDING_PT + (availH - contentH * scale) / 2 - bounds.minY * scale;

	const toPdfX = (x: number): number => x * scale + offsetX;
	const toPdfY = (y: number): number => y * scale + offsetY;

	// Draw connectors first
	for (const link of snapshot.links) {
		const segments = parseSvgPathSegments(link.pathD);
		if (segments.length === 0) continue;

		doc.setDrawColor(...(link.isExSpouse ? COLOR_LINK_EX_SPOUSE : COLOR_LINK_DEFAULT));
		doc.setLineWidth((link.isExSpouse ? 1.8 : 1.4) * scale);
		if (link.isExSpouse) {
			doc.setLineDashPattern([5 * scale, 3 * scale], 0);
		} else {
			doc.setLineDashPattern([], 0);
		}

		for (const poly of segments) {
			for (let idx = 1; idx < poly.length; idx++) {
				const [x1, y1] = poly[idx - 1];
				const [x2, y2] = poly[idx];
				doc.line(toPdfX(x1), toPdfY(y1), toPdfX(x2), toPdfY(y2));
			}
		}
	}
	doc.setLineDashPattern([], 0);

	// Draw cards on top
	for (const card of snapshot.cards) {
		drawChartCard(doc, card, toPdfX, toPdfY, scale);
	}

	doc.save(meta.filename ?? DEFAULT_CHART_PDF_FILENAME);
}

function sampleFanWedgePolygon(wedge: FanWedge): Array<[number, number]> {
	const span = Math.max(wedge.endAngle - wedge.startAngle, 0.001);
	const steps = Math.max(8, Math.ceil((span * 180) / Math.PI / 3));
	const points: Array<[number, number]> = [];

	const toXY = (radius: number, angle: number): [number, number] => {
		const theta = angle - Math.PI / 2;
		return [radius * Math.cos(theta), radius * Math.sin(theta)];
	};

	for (let s = 0; s <= steps; s++) {
		const angle = wedge.startAngle + (span * s) / steps;
		points.push(toXY(wedge.outerRadius, angle));
	}
	for (let s = steps; s >= 0; s--) {
		const angle = wedge.startAngle + (span * s) / steps;
		points.push(toXY(wedge.innerRadius, angle));
	}

	return points;
}

export async function exportFanChartToPdf(
	layout: FanChartLayout,
	meta: ChartPdfMeta
): Promise<void> {
	if (!layout.centerNode) return;
	const { jsPDF: JsPDF } = await import('jspdf');

	const viewRadius = Math.max(layout.maxRadius + 36, 220);
	const diameter = viewRadius * 2;
	const scale = PX_TO_PT;

	const sideW = Math.max(MIN_LANDSCAPE_WIDTH_PT, diameter * scale + PDF_PADDING_PT * 2);
	const sideH = Math.max(
		MIN_LANDSCAPE_HEIGHT_PT,
		diameter * scale + PDF_HEADER_PT + PDF_PADDING_PT * 2
	);
	const doc = new JsPDF({
		orientation: sideW >= sideH ? 'landscape' : 'portrait',
		unit: 'pt',
		format: [sideW, sideH]
	});

	doc.setFillColor(...COLOR_WHITE);
	doc.rect(0, 0, sideW, sideH, 'F');
	drawPdfHeader(doc, meta.title, meta.subtitle);

	const centerX = sideW / 2;
	const centerY = PDF_HEADER_PT + (sideH - PDF_HEADER_PT) / 2;

	// Draw outer descendant wedges
	for (const wedge of layout.wedges) {
		const isFocused = Boolean(meta.focusPersonId && wedge.person.id === meta.focusPersonId);
		const genColor = generationRgb(wedge.person.generationOffset);
		const fill = tintRgb(genColor, isFocused ? 0.36 : 0.22);
		const stroke = isFocused ? COLOR_BRAND_PRIMARY : genColor;

		const pts = sampleFanWedgePolygon(wedge).map<[number, number]>(([x, y]) => [
			centerX + x * scale,
			centerY + y * scale
		]);
		if (pts.length < 3) continue;

		const deltas: Array<[number, number]> = [];
		for (let idx = 1; idx < pts.length; idx++) {
			deltas.push([pts[idx][0] - pts[idx - 1][0], pts[idx][1] - pts[idx - 1][1]]);
		}

		doc.setFillColor(...fill);
		doc.setDrawColor(...stroke);
		doc.setLineWidth((isFocused ? 2.5 : 1.2) * scale);
		if (isFocused) {
			doc.setLineDashPattern([5 * scale, 3 * scale], 0);
		} else {
			doc.setLineDashPattern([], 0);
		}
		doc.lines(deltas, pts[0][0], pts[0][1], [1, 1], 'FD', true);
		doc.setLineDashPattern([], 0);

		if (wedge.labelLines.length > 0) {
			const fontSize = Math.max(7, wedge.labelFontSize * scale);
			const lineHeight = fontSize * 1.2;
			const startOffset = -((wedge.labelLines.length - 1) * lineHeight) / 2;
			const rad = (wedge.labelRotation * Math.PI) / 180;
			const cos = Math.cos(rad);
			const sin = Math.sin(rad);
			const baseX = centerX + wedge.labelX * scale;
			const baseY = centerY + wedge.labelY * scale;

			doc.setFont('helvetica', 'bold');
			doc.setFontSize(fontSize);
			doc.setTextColor(...COLOR_BRAND_INK);

			wedge.labelLines.forEach((line, idx) => {
				const dy = startOffset + idx * lineHeight;
				// Rotate local vertical offset (0, dy) by SVG clockwise labelRotation
				const lx = baseX - dy * sin;
				const ly = baseY + dy * cos;
				doc.text(line, lx, ly, {
					align: 'center',
					baseline: 'middle',
					angle: -wedge.labelRotation
				});
			});
		}
	}

	// Draw center circle
	const center = layout.centerNode;
	const r = center.radius * scale;
	doc.setFillColor(...COLOR_WHITE);
	doc.setDrawColor(...COLOR_BRAND_PRIMARY);
	doc.setLineWidth(3 * scale);
	doc.circle(centerX, centerY, r, 'FD');

	const nameFontSize = Math.max(9, 13 * scale);
	const spouseFontSize = Math.max(8, 11 * scale);
	const nameLineH = nameFontSize * 1.25;
	const spouseLineH = spouseFontSize * 1.25;
	const totalH =
		center.nameLines.length * nameLineH +
		center.spouseLines.length * spouseLineH +
		(center.spouseLines.length > 0 ? 4 * scale : 0);
	let cursorY = centerY - totalH / 2 + nameLineH / 2;

	doc.setFont('helvetica', 'bold');
	doc.setFontSize(nameFontSize);
	doc.setTextColor(...COLOR_BRAND_INK);
	for (const line of center.nameLines) {
		doc.text(line, centerX, cursorY, { align: 'center', baseline: 'middle' });
		cursorY += nameLineH;
	}

	if (center.spouseLines.length > 0) {
		cursorY += 4 * scale;
		doc.setFont('helvetica', 'normal');
		doc.setFontSize(spouseFontSize);
		doc.setTextColor(...COLOR_BRAND_MUTED);
		for (const line of center.spouseLines) {
			doc.text(line, centerX, cursorY, { align: 'center', baseline: 'middle' });
			cursorY += spouseLineH;
		}
	}

	doc.save(meta.filename ?? DEFAULT_CHART_PDF_FILENAME);
}
