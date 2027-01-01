import { describe, expect, it } from 'vitest';
import {
  getOwnedGroupSummaries,
  getPlayerCardLayout,
  getCenterOverlayLayout,
} from '../src/ui/layoutModels';

describe('main screen UI geometry', () => {
  it('keeps a full 28-property player card inside its slot and clear of the action panel', () => {
    const layout = getPlayerCardLayout({
      slot: { x: 1495, y: 23, w: 411, h: 1034 },
      headerHeight: 50,
      slotGap: 32,
      cardCount: 2,
      cardHeight: 292,
    });
    expect(layout.cardsBottom).toBeLessThanOrEqual(layout.slotBottom);
    expect(layout.cardsBottom).toBeLessThan(layout.actionPanelTop);
    expect(layout.cardBottom).toBeLessThanOrEqual(layout.slotBottom);
  });

  it('groups owned tiles by color and preserves building totals', () => {
    const summaries = getOwnedGroupSummaries([
      { tileIndex: 1, group: 'N1', name: 'Củ Chi', houses: 2, hasHotel: false, mortgaged: false },
      { tileIndex: 3, group: 'N1', name: 'Nhà Bè', houses: 1, hasHotel: false, mortgaged: false },
      { tileIndex: 5, group: 'station', name: 'Bến xe Miền Đông', houses: 0, hasHotel: false, mortgaged: false },
    ]);
    expect(summaries).toEqual([
      expect.objectContaining({ key: 'N1', count: 2, houses: 3, hotels: 0 }),
      expect.objectContaining({ key: 'station', count: 1, houses: 0, hotels: 0 }),
    ]);
  });

  it('keeps event and dice overlays outside the market art bounds', () => {
    const layout = getCenterOverlayLayout({ x: 573, y: 153, w: 774, h: 774 });
    expect(layout.event.y + layout.event.h).toBeLessThanOrEqual(layout.market.y);
    expect(layout.dice.y + layout.dice.h).toBeLessThanOrEqual(layout.market.y);
    expect(layout.event.x + layout.event.w / 2).toBe(layout.market.x + layout.market.w / 2);
  });
});
