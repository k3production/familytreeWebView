import { describe, expect, it } from 'vitest';
import {
	getCenterSpouseSlot,
	getSpouseSlotIndex,
	rebalanceMultiSpousePositions,
	type MultiSpouseNode
} from '../multi-spouse-layout.js';

describe('multi-spouse-layout', () => {
	it('computes symmetric slots for 2, 3, and 4 spouses', () => {
		// 2 spouses: Wife1 (0) - Husband (1) - Wife2 (2)
		expect(getCenterSpouseSlot(2)).toBe(1);
		expect([getSpouseSlotIndex(0, 2), getSpouseSlotIndex(1, 2)]).toEqual([0, 2]);

		// 3 spouses: Wife3 (0) - Wife1 (1) - Husband (2) - Wife2 (3)
		expect(getCenterSpouseSlot(3)).toBe(2);
		expect([getSpouseSlotIndex(0, 3), getSpouseSlotIndex(1, 3), getSpouseSlotIndex(2, 3)]).toEqual([
			1, 3, 0
		]);

		// 4 spouses: Wife3 (0) - Wife1 (1) - Husband (2) - Wife2 (3) - Wife4 (4)
		expect(getCenterSpouseSlot(4)).toBe(2);
		expect([
			getSpouseSlotIndex(0, 4),
			getSpouseSlotIndex(1, 4),
			getSpouseSlotIndex(2, 4),
			getSpouseSlotIndex(3, 4)
		]).toEqual([1, 3, 0, 4]);
	});

	it('places Husband between Wife1 and Wife2 in vertical mode and aligns child anchors', () => {
		const wife1: MultiSpouseNode = { data: { id: 'w1' }, x: 270, y: 0 };
		const wife2: MultiSpouseNode = { data: { id: 'w2' }, x: 540, y: 0 };
		const child1: MultiSpouseNode = {
			data: { id: 'c1', rels: { parents: ['h', 'w1'] } },
			x: 100,
			y: 150
		};
		const child2: MultiSpouseNode = {
			data: { id: 'c2', rels: { parents: ['h', 'w2'] } },
			x: 400,
			y: 150
		};
		const husband: MultiSpouseNode = {
			data: { id: 'h' },
			x: 0,
			y: 0,
			spouses: [wife1, wife2],
			children: [child1, child2]
		};

		rebalanceMultiSpousePositions({
			data: [husband, wife1, wife2, child1, child2],
			is_horizontal: false
		});

		// Wife1 (0) - Husband (270) - Wife2 (540)
		expect(wife1.x).toBe(0);
		expect(husband.x).toBe(270);
		expect(wife2.x).toBe(540);

		// Child drop anchors at couple midpoints
		expect(wife1.sx).toBe(135);
		expect(wife2.sx).toBe(405);
		expect(child1.psx).toBe(135);
		expect(child2.psx).toBe(405);
	});

	it('places Wife between Husband1 and Husband2 in horizontal mode using y slots and sx anchor', () => {
		const h1: MultiSpouseNode = { data: { id: 'h1' }, x: 0, y: 128 };
		const h2: MultiSpouseNode = { data: { id: 'h2' }, x: 0, y: 256 };
		const child1: MultiSpouseNode = {
			data: { id: 'c1', rels: { parents: ['w', 'h1'] } },
			x: 300,
			y: 64
		};
		const child2: MultiSpouseNode = {
			data: { id: 'c2', rels: { parents: ['w', 'h2'] } },
			x: 300,
			y: 192
		};
		const wife: MultiSpouseNode = {
			data: { id: 'w' },
			x: 0,
			y: 0,
			spouses: [h1, h2],
			children: [child1, child2]
		};

		rebalanceMultiSpousePositions({ data: [wife, h1, h2, child1, child2], is_horizontal: true });

		expect(h1.y).toBe(0);
		expect(wife.y).toBe(128);
		expect(h2.y).toBe(256);

		// In horizontal mode, family-chart reads other_parent.sx as the y anchor
		expect(h1.sx).toBe(64);
		expect(h2.sx).toBe(192);
		expect(child1.psy).toBe(64);
		expect(child2.psy).toBe(192);
	});
});
