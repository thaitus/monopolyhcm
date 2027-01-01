import type { PropertyGroupId } from '../data';

export interface LayoutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OwnedTileForSummary {
  tileIndex: number;
  group: PropertyGroupId | 'station' | 'utility';
  name: string;
  houses: number;
  hasHotel: boolean;
  mortgaged: boolean;
}

export interface OwnedGroupSummary {
  key: PropertyGroupId | 'station' | 'utility';
  names: string[];
  count: number;
  houses: number;
  hotels: number;
  mortgaged: number;
  tileIndices: number[];
}

export function getOwnedGroupSummaries(tiles: readonly OwnedTileForSummary[]): OwnedGroupSummary[] {
  const groups = new Map<OwnedGroupSummary['key'], OwnedGroupSummary>();
  for (const tile of tiles) {
    let summary = groups.get(tile.group);
    if (!summary) {
      summary = { key: tile.group, names: [], count: 0, houses: 0, hotels: 0, mortgaged: 0, tileIndices: [] };
      groups.set(tile.group, summary);
    }
    summary.names.push(tile.name);
    summary.count += 1;
    summary.houses += tile.hasHotel ? 0 : tile.houses;
    summary.hotels += tile.hasHotel ? 1 : 0;
    summary.mortgaged += tile.mortgaged ? 1 : 0;
    summary.tileIndices.push(tile.tileIndex);
  }
  return [...groups.values()];
}

export function getPlayerCardLayout(input: {
  slot: LayoutRect;
  headerHeight: number;
  slotGap: number;
  cardCount: number;
  cardHeight: number;
}): { cardsBottom: number; cardBottom: number; slotBottom: number; actionPanelTop: number } {
  const slotBottom = input.slot.y + input.slot.h;
  const firstCardY = input.slot.y + input.headerHeight + input.slotGap;
  const cardsBottom = firstCardY + input.cardCount * input.cardHeight + Math.max(0, input.cardCount - 1) * input.slotGap;
  return { cardsBottom, cardBottom: firstCardY + input.cardHeight, slotBottom, actionPanelTop: slotBottom };
}

export function getCenterOverlayLayout(inner: LayoutRect): { event: LayoutRect; dice: LayoutRect; market: LayoutRect } {
  const centerX = inner.x + inner.w / 2;
  const market = { x: centerX - 160, y: inner.y + 250, w: 320, h: 320 };
  return {
    event: { x: centerX - 340, y: inner.y + 118, w: 680, h: 58 },
    dice: { x: centerX - 150, y: inner.y + 180, w: 300, h: 62 },
    market,
  };
}

export function getUiPropertyGroupKey(group: string): PropertyGroupId | 'station' | 'utility' {
  if (group === 'station' || group === 'utility') return group;
  return group as PropertyGroupId;
}
