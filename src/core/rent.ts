import { CHARACTER_SKILLS, GAME_RULES } from '../data';
import {
  countOwnedStations,
  countOwnedUtilities,
  getTile,
  ownsFullGroup,
} from './board';
import { getCampaignRentMultiplier } from './campaign';
import { getEventRentMultiplier } from './events';
import { roundMoney } from './money';
import type { GameState } from './types';

export interface RentCalculationOptions {
  /** Hệ số nhân thêm cho tiền thuê bến/ga/sân bay (ví dụ từ thẻ Cơ hội). */
  stationMultiplier?: number;
  /** Ghi đè hệ số nhân xúc xắc cho Điện lực / Cấp nước (ví dụ thẻ Cơ hội × 10). */
  utilityMultiplierOverride?: number;
  /** Người phải trả thuê (dùng để áp dụng kỹ năng bị động giảm thuê nếu có). */
  payerId?: number;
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
    let rent = tile.rents[0];
    if (prop.hasHotel) {
      rent = tile.rents[5];
    } else if (prop.houses > 0) {
      rent = tile.rents[prop.houses];
    } else if (ownsFullGroup(state, owner.id, tile.group)) {
      rent = tile.rents[0] * GAME_RULES.monopolyUnbuiltRentMultiplier;
    }

    if (
      state.skillsEnabled &&
      owner.skillId === 'co_sau' &&
      ownsFullGroup(state, owner.id, tile.group)
    ) {
      rent *= 1 + CHARACTER_SKILLS.co_sau.monopolyRentBonusRate;
    }
    if (state.eventsEnabled) {
      rent *= getEventRentMultiplier(state, tileIndex);
    }
    rent *= getCampaignRentMultiplier(state, tileIndex);
    return roundMoney(rent);
  }

  const payer =
    options.payerId !== undefined
      ? state.players.find((p) => p.id === options.payerId) ?? null
      : null;

  if (tile.kind === 'station') {
    const ownedCount = countOwnedStations(state, owner.id);
    if (ownedCount <= 0) return 0;
    const base = GAME_RULES.stationRents[Math.min(ownedCount, 4) - 1];
    const mult = options.stationMultiplier ?? 1;
    let rent = base * mult;
    if (state.skillsEnabled && payer?.skillId === 'chu_tu') {
      rent *= 1 - CHARACTER_SKILLS.chu_tu.stationUtilityRentDiscountRate;
    }
    if (state.eventsEnabled) {
      rent *= getEventRentMultiplier(state, tileIndex);
    }
    rent *= getCampaignRentMultiplier(state, tileIndex);
    return roundMoney(rent);
  }

  if (tile.kind === 'utility') {
    const ownedCount = countOwnedUtilities(state, owner.id);
    if (ownedCount <= 0) return 0;
    const mult =
      options.utilityMultiplierOverride ??
      (ownedCount >= 2 ? GAME_RULES.utilityMultipliers[1] : GAME_RULES.utilityMultipliers[0]);
    let rent = diceTotal * mult;
    if (state.skillsEnabled && payer?.skillId === 'chu_tu') {
      rent *= 1 - CHARACTER_SKILLS.chu_tu.stationUtilityRentDiscountRate;
    }
    rent *= getCampaignRentMultiplier(state, tileIndex);
    return roundMoney(rent);
  }

  return 0;
}
