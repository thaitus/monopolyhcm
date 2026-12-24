import { GAME_RULES } from '../data';
import {
  countOwnedStations,
  countOwnedUtilities,
  getTile,
  ownsFullGroup,
} from './board';
import { roundMoney } from './money';
import type { GameState } from './types';

export interface RentCalculationOptions {
  /** Hệ số nhân thêm cho tiền thuê bến/ga/sân bay (ví dụ từ thẻ Cơ hội). */
  stationMultiplier?: number;
  /** Ghi đè hệ số nhân xúc xắc cho Điện lực / Cấp nước (ví dụ thẻ Cơ hội × 10). */
  utilityMultiplierOverride?: number;
}

/**
 * Tính tiền thuê phải trả khi dừng tại `tileIndex`.
 * Trả về 0 nếu ô chưa có chủ, đang thế chấp hoặc chủ đã phá sản.
 */
export function calculateRent(
  state: GameState,
  tileIndex: number,
  diceTotal: number,
  options: RentCalculationOptions = {},
): number {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId === null || prop.mortgaged) {
    return 0;
  }

  const owner = state.players.find((p) => p.id === prop.ownerId);
  if (!owner || owner.bankrupt) {
    return 0;
  }

  if (tile.kind === 'property') {
    if (prop.hasHotel) {
      return roundMoney(tile.rents[5]);
    }
    if (prop.houses > 0) {
      return roundMoney(tile.rents[prop.houses]);
    }
    const baseRent = tile.rents[0];
    if (ownsFullGroup(state, owner.id, tile.group)) {
      return roundMoney(baseRent * GAME_RULES.monopolyUnbuiltRentMultiplier);
    }
    return roundMoney(baseRent);
  }

  if (tile.kind === 'station') {
    const ownedCount = countOwnedStations(state, owner.id);
    if (ownedCount <= 0) return 0;
    const base = GAME_RULES.stationRents[Math.min(ownedCount, 4) - 1];
    const mult = options.stationMultiplier ?? 1;
    return roundMoney(base * mult);
  }

  if (tile.kind === 'utility') {
    const ownedCount = countOwnedUtilities(state, owner.id);
    if (ownedCount <= 0) return 0;
    const mult =
      options.utilityMultiplierOverride ??
      (ownedCount >= 2 ? GAME_RULES.utilityMultipliers[1] : GAME_RULES.utilityMultipliers[0]);
    return roundMoney(diceTotal * mult);
  }

  return 0;
}
