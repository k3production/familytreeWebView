import { describe, expect, it, vi } from 'vitest';
import type { ProjectedFamilyTree, ProjectedTreeNode } from '#lib/types/tree.js';
import {
	computeChartBounds,
	exportFamilyChartToPdf,
	exportFanChartToPdf,
	parseSvgPathSegments,
	type ChartPdfSnapshot
} from '../chart-pdf-export.js';
import { computeFanChartLayout } from '../fan-chart-layout.js';

const mockSave = vi.fn();
const mockLine = vi.fn();
const mockLines = vi.fn();
const mockRect = vi.fn();
const mockRoundedRect = vi.fn();
const mockCircle = vi.fn();
const mockText = vi.fn();

vi.mock('jspdf', () => {
	class MockJsPDF {
		internal = {
			pageSize: {
				getWidth: () => 842,
				getHeight: () => 595
			}
		};
		setFillColor = vi.fn();
		setDrawColor = vi.fn();
		setTextColor = vi.fn();
		setFont = vi.fn();
		setFontSize = vi.fn();
		setLineWidth = vi.fn();
		setLineDashPattern = vi.fn();
		splitTextToSize = vi.fn((text: string) => [text]);
		getTextWidth = vi.fn((text: string) => text.length * 6);
		rect = mockRect;
		roundedRect = mockRoundedRect;
		line = mockLine;
		lines = mockLines;
		circle = mockCircle;
		text = mockText;
		save = mockSave;
	}
	return { jsPDF: MockJsPDF };
});

function makeNode(
	id: string,
	fullName: string,
	generationOffset: number,
	birthOrder: number
): ProjectedTreeNode {
	return {
		id,
		fullName,
		alias: null,
		sex: 'M',
		birthYear: null,
		deathYear: null,
		isDeceased: false,
		generationOffset,
		birthOrder
	};
}

describe('chart-pdf-export', () => {
	it('parses SVG M/L/H/V/C path commands into polyline segments', () => {
		const segments = parseSvgPathSegments('M 0 0 L 100 0 V 50 H 200 C 210 50 220 60 230 70');
		expect(segments).toHaveLength(1);
		expect(segments[0][0]).toEqual([0, 0]);
		expect(segments[0][1]).toEqual([100, 0]);
		expect(segments[0][2]).toEqual([100, 50]);
		expect(segments[0][3]).toEqual([200, 50]);
		expect(segments[0][segments[0].length - 1]).toEqual([230, 70]);
	});

	it('computes combined bounds across cards and links', () => {
		const snapshot: ChartPdfSnapshot = {
			cards: [
				{
					id: 'p1',
					x: 0,
					y: 0,
					width: 240,
					height: 96,
					fullName: 'Budi Santoso',
					sex: 'M',
					generationOffset: 0,
					isDeceased: false,
					isRoot: true,
					isFocused: false,
					isEmpty: false,
					isDuplicate: false,
					collapsedDescendantCount: 0
				}
			],
			links: [{ pathD: 'M 0 48 L 300 180', isExSpouse: false }]
		};

		expect(computeChartBounds(snapshot)).toEqual({
			minX: -120,
			minY: -48,
			maxX: 300,
			maxY: 180
		});
	});

	it('exports Family Chart snapshot to vector PDF with non-PII filename', async () => {
		mockSave.mockClear();
		mockRoundedRect.mockClear();
		mockLine.mockClear();

		const snapshot: ChartPdfSnapshot = {
			cards: [
				{
					id: 'p1',
					x: 0,
					y: 0,
					width: 240,
					height: 96,
					fullName: 'Budi Santoso',
					sex: 'M',
					generationOffset: 0,
					isDeceased: false,
					isRoot: true,
					isFocused: false,
					isEmpty: false,
					isDuplicate: false,
					collapsedDescendantCount: 3
				}
			],
			links: [{ pathD: 'M 0 48 L 0 120', isExSpouse: true }]
		};

		await exportFamilyChartToPdf(snapshot, {
			title: 'Family Tree',
			subtitle: 'Starting Person: Budi Santoso'
		});

		expect(mockRoundedRect).toHaveBeenCalled();
		expect(mockLine).toHaveBeenCalled();
		expect(mockSave).toHaveBeenCalledWith('family-tree-chart.pdf');
	});

	it('exports Fan Chart layout to vector PDF with center circle and wedges', async () => {
		mockSave.mockClear();
		mockLines.mockClear();
		mockCircle.mockClear();

		const tree: ProjectedFamilyTree = {
			rootPersonId: 'root',
			upDepth: 5,
			downDepth: 5,
			maxDepth: 20,
			nodes: [makeNode('root', 'Budi Santoso', 0, 0), makeNode('child', 'Adi Santoso', 1, 1)],
			parentChildEdges: [{ parentId: 'root', childId: 'child' }],
			partnershipEdges: []
		};
		const layout = computeFanChartLayout(tree);

		await exportFanChartToPdf(layout, {
			title: 'Family Tree',
			subtitle: 'Starting Person: Budi Santoso',
			focusPersonId: 'child'
		});

		expect(mockLines).toHaveBeenCalled();
		expect(mockCircle).toHaveBeenCalled();
		expect(mockSave).toHaveBeenCalledWith('family-tree-chart.pdf');
	});
});
