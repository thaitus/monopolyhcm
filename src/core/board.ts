import {
  BOARD_TILES,
  GAME_RULES,
  type PropertyGroupId,
  type PropertyTileConfig,
  type StationTileConfig,
  type TileConfig,
  type UtilityTileConfig,
} from '../data';
import { roundMoney } from './money';
import { getEffectiveBuildCost, getEffectiveUnmortgageCost } from './skills';
import type { GameState, PropertyState } from './types';

export type PurchasableTileConfig = PropertyTileConfig | StationTileConfig | UtilityTileConfig;

export function getTile(tileIndex: number): TileConfig {
  const tile = BOARD_TILES[tileIndex];
  if (!tile) {
    throw new Error(`Không tìm thấy ô bàn cờ tại vị trí ${tileIndex}`);
  }
  return tile;
}

export function isPurchasableTile(tile: TileConfig): tile is PurchasableTileConfig {
  return tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility';
}

export function isPropertyTile(tile: TileConfig): tile is PropertyTileConfig {
  return tile.kind === 'property';
}

export function getPropertyGroupTiles(groupId: PropertyGroupId): PropertyTileConfig[] {
  return BOARD_TILES.filter(
    (tile): tile is PropertyTileConfig => tile.kind === 'property' && tile.group === groupId,
  );
}

export function getStationTiles(): StationTileConfig[] {
  return BOARD_TILES.filter((tile): tile is StationTileConfig => tile.kind === 'station');
}

export function getUtilityTiles(): UtilityTileConfig[] {
  return BOARD_TILES.filter((tile): tile is UtilityTileConfig => tile.kind === 'utility');
}

export function getPropertyState(state: GameState, tileIndex: number): PropertyState | null {
  return state.properties[tileIndex] ?? null;
}

export function getBuildingLevel(prop: PropertyState): number {
  return prop.hasHotel ? GAME_RULES.maxHousesPerProperty + 1 : prop.houses;
}

export function countOwnedInGroup(
  state: GameState,
  playerId: number,
  groupId: PropertyGroupId,
): number {
  return getPropertyGroupTiles(groupId).filter(
    (tile) => state.properties[tile.index]?.ownerId === playerId,
  ).length;
}

export function ownsFullGroup(
  state: GameState,
  playerId: number,
  groupId: PropertyGroupId,
): boolean {
  const groupTiles = getPropertyGroupTiles(groupId);
  return (
    groupTiles.length > 0 &&
    groupTiles.every((tile) => state.properties[tile.index]?.ownerId === playerId)
  );
}

export function countOwnedStations(state: GameState, playerId: number): number {
  return getStationTiles().filter((tile) => state.properties[tile.index]?.ownerId === playerId)
    .length;
}

export function countOwnedUtilities(state: GameState, playerId: number): number {
  return getUtilityTiles().filter((tile) => state.properties[tile.index]?.ownerId === playerId)
    .length;
}

export function isGroupAnyMortgaged(state: GameState, groupId: PropertyGroupId): boolean {
  return getPropertyGroupTiles(groupId).some(
    (tile) => state.properties[tile.index]?.mortgaged === true,
  );
}

export function groupHasBuildings(state: GameState, groupId: PropertyGroupId): boolean {
  return getPropertyGroupTiles(groupId).some((tile) => {
    const prop = state.properties[tile.index];
    return prop ? getBuildingLevel(prop) > 0 : false;
  });
}

export function getMortgageValue(tileIndex: number): number {
  const tile = getTile(tileIndex);
  if (!isPurchasableTile(tile)) return 0;
  return roundMoney(tile.price * GAME_RULES.mortgageRate);
}

export function getUnmortgageCost(tileIndex: number): number {
  const mortgageValue = getMortgageValue(tileIndex);
  return roundMoney(mortgageValue * (1 + GAME_RULES.unmortgageInterestRate));
}

export function getSellBuildingRefund(tileIndex: number): number {
  const tile = getTile(tileIndex);
  if (!isPropertyTile(tile)) return 0;
  return roundMoney(tile.housePrice * GAME_RULES.sellBuildingRate);
}

export function findNearestTileIndex(fromIndex: number, targetIndices: readonly number[]): number {
  let bestIndex = targetIndices[0];
  let bestDistance: number = GAME_RULES.boardSize;
  for (const target of targetIndices) {
    const distance = (target - fromIndex + GAME_RULES.boardSize) % GAME_RULES.boardSize;
    if (distance > 0 && distance < bestDistance) {
      bestDistance = distance;
      bestIndex = target;
    }
  }
  return bestIndex;
}

export function canBuildOnTile(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !isPropertyTile(tile)) {
    return { ok: false, error: 'Ô này không phải đất để xây nhà.' };
  }
  const prop = state.properties[tileIndex];
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (state.tacticsEnabled && player.deferredDebt !== null) {
    return {
      ok: false,
      error: `Đang có khoản nợ hoãn ${player.deferredDebt.amount} tr (hạn Vòng ${player.deferredDebt.dueRound}), không được xây nhà.`,
    };
  }
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, error: 'Bạn không sở hữu ô đất này.' };
  }
  if (!ownsFullGroup(state, playerId, tile.group)) {
    return { ok: false, error: 'Phải sở hữu đủ cả nhóm màu mới được xây.' };
  }
  if (isGroupAnyMortgaged(state, tile.group)) {
    return { ok: false, error: 'Không thể xây khi còn ô trong nhóm đang thế chấp.' };
  }
  const level = getBuildingLevel(prop);
  if (level >= GAME_RULES.maxHousesPerProperty + 1) {
    return { ok: false, error: 'Ô này đã xây cao ốc tối đa.' };
  }
  const groupTiles = getPropertyGroupTiles(tile.group);
  const minLevel = Math.min(...groupTiles.map((t) => getBuildingLevel(state.properties[t.index])));
  if (level > minLevel) {
    return { ok: false, error: 'Phải xây đều giữa các ô trong cùng nhóm màu.' };
  }
  if (level < GAME_RULES.maxHousesPerProperty) {
    if (state.bank.houses < 1) {
      return { ok: false, error: 'Ngân hàng đã hết nhà (tối đa 32 căn).' };
    }
  } else {
    if (state.bank.hotels < 1) {
      return { ok: false, error: 'Ngân hàng đã hết cao ốc (tối đa 12 cao ốc).' };
    }
  }
  const buildCost = getEffectiveBuildCost(state, playerId, tileIndex);
  if (player.cash < buildCost) {
    return { ok: false, error: `Không đủ ${buildCost} triệu để xây.` };
  }
  return { ok: true };
}

export function canSellBuildingOnTile(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !isPropertyTile(tile)) {
    return { ok: false, error: 'Ô này không có nhà để bán.' };
  }
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, error: 'Bạn không sở hữu ô đất này.' };
  }
  const level = getBuildingLevel(prop);
  if (level <= 0) {
    return { ok: false, error: 'Ô này chưa có nhà hoặc cao ốc để bán.' };
  }
  const groupTiles = getPropertyGroupTiles(tile.group);
  const maxLevel = Math.max(...groupTiles.map((t) => getBuildingLevel(state.properties[t.index])));
  if (level < maxLevel) {
    return { ok: false, error: 'Phải bán nhà đều từ ô đang có nhiều nhà nhất.' };
  }
  if (prop.hasHotel && state.bank.houses < GAME_RULES.maxHousesPerProperty) {
    return {
      ok: false,
      error: `Ngân hàng không đủ ${GAME_RULES.maxHousesPerProperty} nhà để hạ cao ốc.`,
    };
  }
  return { ok: true };
}

export function canMortgageTile(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !isPurchasableTile(tile)) {
    return { ok: false, error: 'Ô này không thể thế chấp.' };
  }
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, error: 'Bạn không sở hữu ô đất này.' };
  }
  if (prop.mortgaged) {
    return { ok: false, error: 'Ô đất này đang được thế chấp.' };
  }
  if (isPropertyTile(tile) && groupHasBuildings(state, tile.group)) {
    return { ok: false, error: 'Phải bán hết nhà trong nhóm màu trước khi thế chấp.' };
  }
  return { ok: true };
}

export function canUnmortgageTile(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !isPurchasableTile(tile)) {
    return { ok: false, error: 'Ô này không thể chuộc lại.' };
  }
  const prop = state.properties[tileIndex];
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (!prop || prop.ownerId !== playerId) {
    return { ok: false, error: 'Bạn không sở hữu ô đất này.' };
  }
  if (!prop.mortgaged) {
    return { ok: false, error: 'Ô đất này chưa thế chấp.' };
  }
  const cost = getEffectiveUnmortgageCost(state, playerId, tileIndex);
  if (player.cash < cost) {
    return { ok: false, error: `Cần ${cost} triệu để chuộc lại ô đất này.` };
  }
  return { ok: true };
}

export function countPlayerBuildings(
  state: GameState,
  playerId: number,
): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  for (const tile of BOARD_TILES) {
    if (!isPropertyTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;
    if (prop.hasHotel) {
      hotels += 1;
    } else {
      houses += prop.houses;
    }
  }
  return { houses, hotels };
}

export function calculateNetWorth(state: GameState, playerId: number): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.cash;
  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;
    total += prop.mortgaged ? getMortgageValue(tile.index) : tile.price;
    if (isPropertyTile(tile)) {
      const buildingCount = prop.hasHotel ? GAME_RULES.maxHousesPerProperty + 1 : prop.houses;
      total += roundMoney(buildingCount * tile.housePrice * GAME_RULES.sellBuildingRate);
    }
  }
  return roundMoney(total);
}
