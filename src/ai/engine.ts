import {
  AI_DIFFICULTIES,
  AI_PROFILES,
  AI_TUNING,
  BOARD_TILES,
  GAME_RULES,
  TACTIC_CARDS,
  TACTIC_RARITIES,
  TACTIC_RULES,
  type AiDifficulty,
  type AiPersonalityId,
  type TacticCardId,
} from '../data';
import {
  calculateNetWorth,
  calculateRent,
  canBuildOnTile,
  canDeferCurrentDebt,
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  countOwnedInGroup,
  findNearestTileIndex,
  getChuTuActiveSkillCash,
  getEffectiveBuildCost,
  getEffectivePurchasePrice,
  getEffectiveTaxAmount,
  getEffectiveUnmortgageCost,
  getMortgageValue,
  getPropertyGroupTiles,
  getStationTiles,
  getTile,
  isPropertyTile,
  isPurchasableTile,
  nextFloat,
  nextInt,
  ownsFullGroup,
  roundMoney,
  validateAction,
  validatePayDeferredDebt,
  validateUseActiveSkill,
  type GameAction,
  type GameState,
  type RngState,
  type TradeOffer,
} from '../core';
import {
  computeReserveCash,
  countUnownedPurchasableTiles,
  estimateBlockDamage,
  estimateDangerRentAhead,
  evaluateBuildPriority,
  evaluateTileValue,
  evaluateTradeNetValue,
  evaluateTradeRelativeAdvantage,
} from './valuation';

export interface AiAgentConfig {
  personality: AiPersonalityId;
  difficulty: AiDifficulty;
}

export interface AiTurnMemory {
  turnKey: string;
  actionsTaken: number;
  tradeProposals: number;
  mortgagedTiles: Set<number>;
  unmortgagedTiles: Set<number>;
  proposedTradeKeys: Set<string>;
}

export function createTurnMemory(state: GameState, playerId: number): AiTurnMemory {
  return {
    turnKey: `${state.round}:${state.turn}:${playerId}`,
    actionsTaken: 0,
    tradeProposals: 0,
    mortgagedTiles: new Set<number>(),
    unmortgagedTiles: new Set<number>(),
    proposedTradeKeys: new Set<string>(),
  };
}

export interface AiDecisionResult {
  action: GameAction;
  rng: RngState;
  memory: AiTurnMemory;
}

function applyNoise(
  value: number,
  noiseAmplitude: number,
  rng: RngState,
): { value: number; rng: RngState } {
  if (noiseAmplitude <= 0) return { value, rng };
  const step = nextFloat(rng);
  const factor = 1 + (step.value * 2 - 1) * noiseAmplitude;
  return { value: value * factor, rng: step.rng };
}

function ensureValidAction(
  state: GameState,
  playerId: number,
  preferred: GameAction,
  fallback: GameAction,
): GameAction {
  if (validateAction(state, playerId, preferred).ok) {
    return preferred;
  }
  if (validateAction(state, playerId, fallback).ok) {
    return fallback;
  }
  return preferred;
}

function pickLiquidationAction(
  state: GameState,
  playerId: number,
): GameAction | null {
  // Ưu tiên 1: thế chấp đất lẻ không thuộc nhóm màu đã đủ (giá thấp / lợi ích thấp trước)
  const ownedTiles = BOARD_TILES.filter(
    (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === playerId,
  );

  const mortgageCandidates = ownedTiles
    .filter((t) => canMortgageTile(state, playerId, t.index).ok)
    .map((t) => {
      let penalty = 1;
      if (isPropertyTile(t)) {
        const groupSize = getPropertyGroupTiles(t.group).length;
        const ownedInGroup = countOwnedInGroup(state, playerId, t.group);
        if (ownedInGroup >= groupSize) penalty = 3.5;
        else if (ownedInGroup > 1) penalty = AI_TUNING.breakGroupPenalty;
      } else if (t.kind === 'station') {
        penalty = 1.6;
      }
      const value = getMortgageValue(t.index);
      return { tileIndex: t.index, score: penalty * value };
    })
    .sort((a, b) => a.score - b.score);

  if (mortgageCandidates.length > 0) {
    return { type: 'mortgage_property', tileIndex: mortgageCandidates[0].tileIndex };
  }

  // Ưu tiên 2: bán nhà từ nhóm có giá trị lợi nhuận thấp nhất (tôn trọng luật bán đều)
  const sellCandidates = ownedTiles
    .filter((t) => isPropertyTile(t) && canSellBuildingOnTile(state, playerId, t.index).ok)
    .map((t) => ({ tileIndex: t.index, price: isPurchasableTile(t) ? t.price : 0 }))
    .sort((a, b) => a.price - b.price);

  if (sellCandidates.length > 0) {
    return { type: 'sell_building', tileIndex: sellCandidates[0].tileIndex };
  }

  return null;
}

function getEffectiveBuildReserve(
  config: AiAgentConfig,
  reserveCash: number,
  targetLevel: number,
): number {
  const profile = AI_PROFILES[config.personality];
  if (config.difficulty === 'hard' && targetLevel < 3) {
    // Mức Khó ưu tiên đẩy nhanh nhóm màu đã đủ lên mốc vàng 3 nhà (tiền thuê nhảy vọt mạnh nhất).
    return Math.min(reserveCash, 90);
  }
  return Math.min(reserveCash, profile.buildReserveCash);
}

function chooseBuildAction(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  reserveCash: number,
): GameAction | null {
  const profile = AI_PROFILES[config.personality];
  const player = state.players.find((p) => p.id === playerId)!;

  let bestTileIndex: number | null = null;
  let bestScore = 0;

  for (const tile of BOARD_TILES) {
    if (!isPropertyTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;
    if (!canBuildOnTile(state, playerId, tile.index).ok) continue;

    const currentLevel = prop.hasHotel ? 5 : prop.houses;
    const effectiveReserve = getEffectiveBuildReserve(config, reserveCash, currentLevel);
    const buildCost = getEffectiveBuildCost(state, playerId, tile.index);
    if (player.cash - buildCost < effectiveReserve) continue;

    const score = evaluateBuildPriority(state, playerId, tile.index, profile);
    if (score > bestScore) {
      bestScore = score;
      bestTileIndex = tile.index;
    }
  }

  if (bestTileIndex !== null) {
    return { type: 'build_house', tileIndex: bestTileIndex };
  }
  return null;
}

function chooseMortgageToBuildAction(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  reserveCash: number,
  memory: AiTurnMemory,
): GameAction | null {
  const profile = AI_PROFILES[config.personality];
  const isHard = config.difficulty === 'hard';
  if (!profile.allowMortgageToBuild && !isHard) return null;

  const player = state.players.find((p) => p.id === playerId)!;
  const targetBuildTile = BOARD_TILES.find((t) => {
    if (!isPropertyTile(t)) return false;
    const prop = state.properties[t.index];
    if (!prop || prop.ownerId !== playerId) return false;
    if (!ownsFullGroup(state, playerId, t.group)) return false;
    if (prop.hasHotel || prop.houses >= 3) return false;
    const buildCost = getEffectiveBuildCost(state, playerId, t.index);
    const needed = buildCost + getEffectiveBuildReserve(config, reserveCash, prop.houses);
    return player.cash < needed;
  });
  if (!targetBuildTile || !isPropertyTile(targetBuildTile)) return null;

  const buildProp = state.properties[targetBuildTile.index];
  const neededCash =
    getEffectiveBuildCost(state, playerId, targetBuildTile.index) +
    getEffectiveBuildReserve(config, reserveCash, buildProp.houses);

  // Chỉ thế chấp khi tổng tiền sau thế chấp đủ xây ngay để tránh cầm đất vô ích.
  const spareCandidates = BOARD_TILES.filter((t) => {
    if (!isPurchasableTile(t)) return false;
    if (memory.unmortgagedTiles.has(t.index)) return false;
    if (!canMortgageTile(state, playerId, t.index).ok) return false;
    if (isPropertyTile(t)) {
      if (ownsFullGroup(state, playerId, t.group)) return false;
      if (countOwnedInGroup(state, playerId, t.group) >= 2) return false;
    } else if (t.kind === 'station') {
      return false;
    }
    return true;
  });

  if (spareCandidates.length === 0) return null;

  // Chọn ô lẻ đủ giúp chạm ngưỡng xây nhanh nhất (hoặc ô rẻ nhất trong nhóm lẻ)
  const bestSpare = spareCandidates
    .map((t) => ({ tileIndex: t.index, mortVal: getMortgageValue(t.index) }))
    .sort((a, b) => {
      const aCovers = player.cash + a.mortVal >= neededCash ? 0 : 1;
      const bCovers = player.cash + b.mortVal >= neededCash ? 0 : 1;
      if (aCovers !== bCovers) return aCovers - bCovers;
      return a.mortVal - b.mortVal;
    })[0];

  // Nếu thế chấp tối đa 1 ô cũng không đủ xây thì không tự thế chấp lẻ tẻ
  if (isHard && player.cash + bestSpare.mortVal < neededCash) {
    return null;
  }

  return { type: 'mortgage_property', tileIndex: bestSpare.tileIndex };
}

function chooseUnmortgageAction(
  state: GameState,
  playerId: number,
  reserveCash: number,
  memory: AiTurnMemory,
): GameAction | null {
  const player = state.players.find((p) => p.id === playerId)!;
  let bestTileIndex: number | null = null;
  let bestPriority = -1;

  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    if (memory.mortgagedTiles.has(tile.index)) continue;
    if (!canUnmortgageTile(state, playerId, tile.index).ok) continue;

    const cost = getEffectiveUnmortgageCost(state, playerId, tile.index);
    if (player.cash - cost < reserveCash * AI_TUNING.unmortgageBufferRatio) continue;

    let priority = tile.price;
    if (isPropertyTile(tile) && ownsFullGroup(state, playerId, tile.group)) {
      priority += 1000;
    } else if (tile.kind === 'station') {
      priority += 300;
    }

    if (priority > bestPriority) {
      bestPriority = priority;
      bestTileIndex = tile.index;
    }
  }

  if (bestTileIndex !== null) {
    return { type: 'unmortgage_property', tileIndex: bestTileIndex };
  }
  return null;
}

function isNetWorthLeader(state: GameState, targetPlayerId: number): boolean {
  const targetWorth = calculateNetWorth(state, targetPlayerId);
  let maxWorth = Number.NEGATIVE_INFINITY;
  for (const p of state.players) {
    if (p.bankrupt) continue;
    const w = calculateNetWorth(state, p.id);
    if (w > maxWorth) maxWorth = w;
  }
  return targetWorth >= maxWorth;
}

function evaluateHardTradeEligibility(
  state: GameState,
  playerId: number,
  offer: TradeOffer,
): {
  allowed: boolean;
  score: number;
  adv: ReturnType<typeof evaluateTradeRelativeAdvantage>;
} {
  const partnerId = offer.toPlayerId === playerId ? offer.fromPlayerId : offer.toPlayerId;
  const adv = evaluateTradeRelativeAdvantage(state, playerId, offer);
  if (adv.myGain <= 0) {
    return { allowed: false, score: Number.NEGATIVE_INFINITY, adv };
  }

  const partnerIsLeader = isNetWorthLeader(state, partnerId);
  if (partnerIsLeader) {
    // Chỉ giữ luật "đối thủ không được lợi hơn mình" khi đối tác đang dẫn đầu tổng tài sản
    return {
      allowed: adv.relativeAdvantage >= 0,
      score: adv.relativeAdvantage + (adv.iGainMonopoly ? 120 : 0),
      adv,
    };
  }

  // Với người không dẫn đầu: được đổi đôi bên cùng có lợi, nhất là khi giúp chính mình đủ nhóm màu
  const mutuallyBeneficial = adv.partnerGain >= 0 || adv.relativeAdvantage >= 0;
  return {
    allowed: mutuallyBeneficial || adv.iGainMonopoly,
    score: adv.myGain + (adv.iGainMonopoly ? 240 : 0) - adv.partnerGain * 0.25,
    adv,
  };
}

function tryBuildStrategicTradeProposal(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  reserveCash: number,
  memory: AiTurnMemory,
  rng: RngState,
): { action: GameAction | null; rng: RngState } {
  const profile = AI_PROFILES[config.personality];
  const difficulty = AI_DIFFICULTIES[config.difficulty];
  if (memory.tradeProposals >= AI_TUNING.maxTradeProposalsPerTurn) {
    return { action: null, rng };
  }

  const roll = nextFloat(rng);
  let nextRng = roll.rng;
  if (roll.value > difficulty.tradeProposalChance) {
    return { action: null, rng: nextRng };
  }

  const player = state.players.find((p) => p.id === playerId)!;
  const availableCash = Math.max(0, player.cash - (config.difficulty === 'hard' ? Math.min(100, reserveCash) : reserveCash));

  let bestHardOffer: TradeOffer | null = null;
  let bestHardScore = Number.NEGATIVE_INFINITY;

  const considerOffer = (offer: TradeOffer): GameAction | null => {
    if (!validateAction(state, playerId, { type: 'propose_trade', offer }).ok) {
      return null;
    }
    if (config.difficulty === 'hard') {
      const check = evaluateHardTradeEligibility(state, playerId, offer);
      if (check.allowed && check.score > bestHardScore) {
        bestHardScore = check.score;
        bestHardOffer = offer;
      }
      return null;
    }
    return { type: 'propose_trade', offer };
  };

  // Tìm ô đối thủ giữ mà AI chỉ thiếu đúng 1 ô để đủ nhóm màu
  for (const tile of BOARD_TILES) {
    if (!isPropertyTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId === null || prop.ownerId === playerId) continue;

    const partner = state.players.find((p) => p.id === prop.ownerId);
    if (!partner || partner.bankrupt) continue;

    const groupTiles = getPropertyGroupTiles(tile.group);
    const myOwned = countOwnedInGroup(state, playerId, tile.group);
    if (myOwned !== groupTiles.length - 1) continue;

    const key = `${partner.id}:${tile.index}`;
    if (memory.proposedTradeKeys.has(key)) continue;

    const valuation = evaluateTileValue(state, playerId, tile.index, profile, difficulty);
    // Giá muốn mua điều chỉnh theo mức độ ép giá của tính cách (Chú Tư ép giá thấp hơn!)
    const fairCash = roundMoney(tile.price * (1.25 / profile.tradeOfferGreed));
    const maxCash = Math.min(availableCash, Math.max(tile.price, roundMoney(valuation.estimatedValue * 0.95)));

    // Option 0 (ưu tiên cao nhất): Đổi đôi bên cùng đủ nhóm màu (phá thế bế tắc)
    const mutualGiveTile = BOARD_TILES.find((cand) => {
      if (!isPropertyTile(cand)) return false;
      const candProp = state.properties[cand.index];
      if (!candProp || candProp.ownerId !== playerId) return false;
      if (cand.group === tile.group) return false;
      if (ownsFullGroup(state, playerId, cand.group)) return false;
      const pGroupSize = getPropertyGroupTiles(cand.group).length;
      const partnerOwned = countOwnedInGroup(state, partner.id, cand.group);
      return partnerOwned === pGroupSize - 1;
    });

    if (mutualGiveTile && isPropertyTile(mutualGiveTile)) {
      const rawDiff = roundMoney((tile.price - mutualGiveTile.price) * (1 / profile.tradeOfferGreed));
      const offerCash = rawDiff > 0 ? Math.min(availableCash, rawDiff) : 0;
      const requestCash = rawDiff < 0 ? Math.min(partner.cash, -rawDiff) : 0;
      const offer: TradeOffer = {
        fromPlayerId: playerId,
        toPlayerId: partner.id,
        offerCash,
        offerTileIndices: [mutualGiveTile.index],
        offerJailCards: 0,
        requestCash,
        requestTileIndices: [tile.index],
        requestJailCards: 0,
      };
      const picked = considerOffer(offer);
      if (picked) return { action: picked, rng: nextRng };
    }

    // Option A: đổi 1 ô lẻ + tiền mặt
    const spareTile = BOARD_TILES.find((cand) => {
      if (!isPropertyTile(cand)) return false;
      const candProp = state.properties[cand.index];
      if (!candProp || candProp.ownerId !== playerId) return false;
      if (cand.group === tile.group) return false;
      if (ownsFullGroup(state, playerId, cand.group)) return false;
      if (countOwnedInGroup(state, playerId, cand.group) >= 2) return false;
      return true;
    });

    if (spareTile && isPropertyTile(spareTile)) {
      const cashDiff = Math.max(0, Math.min(maxCash, roundMoney(fairCash - spareTile.price)));
      const offer: TradeOffer = {
        fromPlayerId: playerId,
        toPlayerId: partner.id,
        offerCash: cashDiff,
        offerTileIndices: [spareTile.index],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [tile.index],
        requestJailCards: 0,
      };
      const picked = considerOffer(offer);
      if (picked) return { action: picked, rng: nextRng };
    }

    // Option B: mua thẳng bằng tiền mặt
    if (maxCash >= fairCash && fairCash > 0) {
      const offer: TradeOffer = {
        fromPlayerId: playerId,
        toPlayerId: partner.id,
        offerCash: fairCash,
        offerTileIndices: [],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [tile.index],
        requestJailCards: 0,
      };
      const picked = considerOffer(offer);
      if (picked) return { action: picked, rng: nextRng };
    }

    // Option C (chỉ mức Khó): đề nghị mua bằng tiền mặt nhỉnh hơn niêm yết (1.2x) khi đối thủ không đủ bộ,
    // để tăng tỉ lệ đối tác đồng ý mà vẫn giữ chắc `myGain > 0 && myGain >= partnerGain`.
    if (config.difficulty === 'hard') {
      const cashOffer = roundMoney(tile.price * 1.2);
      if (availableCash >= cashOffer) {
        considerOffer({
          fromPlayerId: playerId,
          toPlayerId: partner.id,
          offerCash: cashOffer,
          offerTileIndices: [],
          offerJailCards: 0,
          requestCash: 0,
          requestTileIndices: [tile.index],
          requestJailCards: 0,
        });
      }
    }
  }

  if (bestHardOffer) {
    return { action: { type: 'propose_trade', offer: bestHardOffer }, rng: nextRng };
  }

  return { action: null, rng: nextRng };
}

function considerActiveSkill(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  reserveCash: number,
  rng: RngState,
): { useSkill: boolean; rng: RngState } {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !validateUseActiveSkill(state, playerId).ok) {
    return { useSkill: false, rng };
  }

  const profile = AI_PROFILES[config.personality];
  const difficulty = AI_DIFFICULTIES[config.difficulty];
  const isEasy = config.difficulty === 'easy';
  const isHard = config.difficulty === 'hard';

  switch (player.skillId) {
    case 'player_main': {
      const stationIdx = findNearestTileIndex(
        player.position,
        getStationTiles().map((t) => t.index),
      );
      const stationProp = state.properties[stationIdx];
      const wrapsGo = stationIdx < player.position;
      const stationIsUnowned = stationProp?.ownerId === null;
      const stationIsOpponent =
        stationProp?.ownerId !== null && stationProp?.ownerId !== playerId && !stationProp?.mortgaged;
      const stationRent = stationIsOpponent
        ? calculateRent(state, stationIdx, 0, { payerId: playerId })
        : 0;

      if (isEasy) {
        const roll = nextFloat(rng);
        return { useSkill: roll.value < 0.35, rng: roll.rng };
      }

      if (isHard) {
        const danger = estimateDangerRentAhead(state, playerId, 12);
        const goodUnowned = stationIsUnowned && player.cash >= GAME_RULES.stationPrice;
        const goodEscape = danger.maxRentAhead >= 220 && stationRent < danger.maxRentAhead * 0.5;
        const goodPassGo = wrapsGo && player.cash < reserveCash + 180 && stationRent <= 50;
        return { useSkill: goodUnowned || goodEscape || goodPassGo, rng };
      }

      // normal
      return {
        useSkill:
          (stationIsUnowned && player.cash >= GAME_RULES.stationPrice) ||
          (wrapsGo && player.cash < reserveCash && !stationIsOpponent),
        rng,
      };
    }

    case 'co_sau': {
      if (state.pendingBuyTileIndex === null) return { useSkill: false, rng };
      const tile = getTile(state.pendingBuyTileIndex);
      if (!isPurchasableTile(tile)) return { useSkill: false, rng };

      if (isEasy) {
        const roll = nextFloat(rng);
        return { useSkill: roll.value < 0.45 && player.cash >= tile.price * 0.75, rng: roll.rng };
      }

      const valuation = evaluateTileValue(state, playerId, tile.index, profile, difficulty);
      const discountEst = Math.min(80, roundMoney(tile.price * 0.25));
      const discountedPrice = tile.price - discountEst;
      if (player.cash < discountedPrice) return { useSkill: false, rng };

      if (isHard) {
        // Chỉ kích hoạt khi tiết kiệm lớn (ô >= 220 tr) hoặc giúp đủ bộ / chặn bộ / đủ tiền mua nhờ giảm giá
        const savesBig = tile.price >= 220;
        const crucial =
          valuation.completesOwnMonopoly ||
          valuation.blocksOpponentMonopoly ||
          player.cash < tile.price;
        return { useSkill: savesBig || crucial, rng };
      }

      return {
        useSkill: tile.price >= 180 || valuation.completesOwnMonopoly || player.cash < tile.price,
        rng,
      };
    }

    case 'chu_tu': {
      const cashGain = getChuTuActiveSkillCash(state, playerId);
      if (isEasy) {
        const roll = nextFloat(rng);
        return { useSkill: roll.value < 0.55, rng: roll.rng };
      }
      if (isHard) {
        const bigPayout = cashGain >= 120;
        const solidPayout = cashGain >= 90 && player.cash < reserveCash * 1.45;
        const emergency = player.cash < Math.max(160, reserveCash * 0.9);
        return { useSkill: bigPayout || solidPayout || emergency, rng };
      }
      return { useSkill: cashGain >= 90 || player.cash < reserveCash, rng };
    }

    case 'anh_bay': {
      const unownedRatio = countUnownedPurchasableTiles(state).ratio;
      const danger = estimateDangerRentAhead(state, playerId, 12);

      if (isEasy) {
        const roll = nextFloat(rng);
        return {
          useSkill:
            (player.inJail && state.phase === 'pre_roll' && roll.value < 0.65) ||
            (!player.inJail && state.phase === 'post_roll' && roll.value < 0.5),
          rng: roll.rng,
        };
      }

      if (player.inJail && state.phase === 'pre_roll') {
        if (isHard) {
          return {
            useSkill:
              unownedRatio >= AI_TUNING.earlyGameUnownedRatio ||
              danger.maxRentAhead < profile.preferredJailStayDangerRent,
            rng,
          };
        }
        return { useSkill: unownedRatio >= 0.25, rng };
      }

      if (!player.inJail && state.phase === 'post_roll') {
        if (isHard) {
          return {
            useSkill:
              unownedRatio >= 0.25 &&
              danger.maxRentAhead < Math.max(260, player.cash * 0.55),
            rng,
          };
        }
        return { useSkill: unownedRatio >= 0.3 && danger.maxRentAhead < 380, rng };
      }

      return { useSkill: false, rng };
    }

    default:
      return { useSkill: false, rng };
  }
}

/**
 * Hàm quyết định hành động thuần cho AI.
 * CHỈ đọc trạng thái công khai của `state` (KHÔNG đọc `state.rng` hay `state.decks`).
 * Mọi ngẫu nhiên dùng `aiRng` riêng biệt và có seed.
 */
export function chooseAiAction(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  aiRng: RngState,
  incomingMemory?: AiTurnMemory,
): AiDecisionResult {
  const profile = AI_PROFILES[config.personality];
  const difficulty = AI_DIFFICULTIES[config.difficulty];
  const player = state.players.find((p) => p.id === playerId)!;

  let rng = aiRng;
  const currentKey = `${state.round}:${state.turn}:${playerId}`;
  const memory: AiTurnMemory =
    incomingMemory && incomingMemory.turnKey === currentKey
      ? incomingMemory
      : createTurnMemory(state, playerId);

  const reserveCash = computeReserveCash(state, playerId, profile, difficulty);

  // 0a. Pha chỉnh ±1 bước (sau đổ xúc xắc, trước khi di chuyển)
  if (state.phase === 'step_adjust' && state.pendingStepAdjust) {
    const pending = state.pendingStepAdjust;
    const scoreLanding = (steps: number): number => {
      const targetIdx = (player.position + steps) % GAME_RULES.boardSize;
      const wrapsGo = player.position + steps >= GAME_RULES.boardSize;
      const tile = getTile(targetIdx);
      let score = wrapsGo ? 160 : 0;

      if (tile.kind === 'go_to_jail') {
        score -= 130;
      } else if (tile.kind === 'tax') {
        score -= getEffectiveTaxAmount(state, playerId, tile.amount);
      } else if (tile.kind === 'go') {
        score += 40;
      } else if (isPurchasableTile(tile)) {
        const prop = state.properties[targetIdx];
        if (prop.ownerId === null) {
          if (player.deferredDebt === null && player.cash >= tile.price) {
            const val = evaluateTileValue(state, playerId, targetIdx, profile, difficulty);
            score += Math.min(260, Math.max(20, val.estimatedValue - tile.price + (val.completesOwnMonopoly ? 180 : 0)));
          }
        } else if (prop.ownerId !== playerId && !prop.mortgaged) {
          const rent = calculateRent(state, targetIdx, pending.baseSteps, { payerId: playerId });
          score -= rent * (rent > player.cash * 0.5 ? 1.5 : 1.0);
        }
      }
      return score;
    };

    if (config.difficulty === 'easy') {
      const roll = nextFloat(rng);
      rng = roll.rng;
      if (roll.value < 0.35) {
        const pick = nextInt(rng, 0, 1);
        rng = pick.rng;
        const delta: -1 | 1 = pick.value === 0 ? -1 : 1;
        return { action: { type: 'choose_step_adjust', delta }, rng, memory };
      }
      return { action: { type: 'choose_step_adjust', delta: 0 }, rng, memory };
    }

    const baseScore = scoreLanding(pending.baseSteps);
    const minusScore = scoreLanding(Math.max(1, pending.baseSteps - 1));
    const plusScore = scoreLanding(pending.baseSteps + 1);
    const threshold = config.difficulty === 'hard' ? 55 : 105;

    let bestDelta: -1 | 0 | 1 = 0;
    let bestGain = threshold;
    if (minusScore - baseScore > bestGain) {
      bestGain = minusScore - baseScore;
      bestDelta = -1;
    }
    if (plusScore - baseScore > bestGain) {
      bestGain = plusScore - baseScore;
      bestDelta = 1;
    }
    return { action: { type: 'choose_step_adjust', delta: bestDelta }, rng, memory };
  }

  // 0b. Pha quyết định dùng thẻ Miễn tiền thuê / Giảm nửa tiền thuê
  if (state.phase === 'rent_decision' && state.pendingRentDecision) {
    const rent = state.pendingRentDecision.fullRent;
    const hasFree = player.tacticCards.includes('free_rent');
    const hasHalf = player.tacticCards.includes('half_rent');
    if (hasFree) {
      const useFree =
        config.difficulty === 'easy'
          ? rent >= 60
          : rent >= 180 || rent > player.cash * 0.32 || player.cash < rent;
      if (useFree) {
        return { action: { type: 'use_tactic_free_rent' }, rng, memory };
      }
    }
    if (hasHalf) {
      const useHalf =
        config.difficulty === 'easy'
          ? rent >= 40
          : config.difficulty === 'hard'
            ? rent >= 180 || rent > player.cash * 0.35 || player.cash < rent
            : rent >= 140 || rent > player.cash * 0.45 || player.cash < rent;
      if (useHalf) {
        return { action: { type: 'use_tactic_half_rent' }, rng, memory };
      }
    }
    return { action: { type: 'pay_rent_full' }, rng, memory };
  }

  // 0c. Pha mở hòm thẻ mưu kế kiểu CS2 khi qua Xuất phát
  if (state.phase === 'tactic_choice' && state.pendingTacticOffer) {
    const options = state.pendingTacticOffer.options;
    const wonCard = state.pendingTacticOffer.wonCardId ?? options[0];
    const isFull = player.tacticCards.length >= TACTIC_RULES.maxCards;

    if (!isFull) {
      return { action: { type: 'pick_tactic_card', cardId: wonCard }, rng, memory };
    }

    const cardScore = (cid: TacticCardId): number => {
      const baseRank = TACTIC_RARITIES[TACTIC_CARDS[cid].rarity].tierRank * 10;
      if (cid === 'half_rent') return baseRank + 3;
      if (cid === 'step_adjust') return baseRank + (config.difficulty === 'hard' ? 2 : 1);
      if (cid === 'defer_debt') return baseRank + (config.difficulty === 'hard' ? 1 : 2);
      return baseRank + 2;
    };

    const wonScore = cardScore(wonCard);
    let worstIdx = -1;
    let worstScore = Number.POSITIVE_INFINITY;
    player.tacticCards.forEach((cid, idx) => {
      const sc = cardScore(cid);
      if (sc < worstScore) {
        worstScore = sc;
        worstIdx = idx;
      }
    });

    if (worstIdx >= 0 && wonScore > worstScore) {
      return {
        action: { type: 'pick_tactic_card', cardId: wonCard, replaceIndex: worstIdx },
        rng,
        memory,
      };
    }
    return { action: { type: 'pick_tactic_card', cardId: null }, rng, memory };
  }

  // 1. Pha xử lý nợ
  if (state.phase === 'debt') {
    const debt = state.pendingDebts[0];
    if (debt && player.cash >= debt.amount) {
      return { action: { type: 'pay_debt' }, rng, memory };
    }
    if (
      debt &&
      state.tacticsEnabled &&
      player.tacticCards.includes('instant_cash_100') &&
      validateAction(state, playerId, { type: 'use_tactic_instant_cash' }).ok
    ) {
      return { action: { type: 'use_tactic_instant_cash' }, rng, memory };
    }
    if (debt && canDeferCurrentDebt(state, playerId)) {
      const shouldDefer =
        config.difficulty === 'easy'
          ? player.cash < debt.amount
          : debt.amount >= 100 || player.cash < debt.amount;
      if (shouldDefer) {
        return { action: { type: 'use_tactic_defer_debt' }, rng, memory };
      }
    }
    const liquidate = pickLiquidationAction(state, playerId);
    if (liquidate && validateAction(state, playerId, liquidate).ok) {
      return { action: liquidate, rng, memory };
    }
    return { action: { type: 'declare_bankruptcy' }, rng, memory };
  }

  // 2. Pha phản hồi giao dịch đổi đất
  if (state.phase === 'trade_response' && state.pendingTrade) {
    if (config.difficulty === 'hard') {
      // Mức Khó: chỉ chặn "đối thủ lợi hơn" khi đối tác đang dẫn đầu tổng tài sản;
      // với người không dẫn đầu cho phép kèo đôi bên cùng có lợi (nhất là giúp mình đủ nhóm).
      const check = evaluateHardTradeEligibility(state, playerId, state.pendingTrade.offer);
      return {
        action: check.allowed ? { type: 'accept_trade' } : { type: 'reject_trade' },
        rng,
        memory,
      };
    }

    const evalRes = evaluateTradeNetValue(
      state,
      playerId,
      state.pendingTrade.offer,
      profile,
      difficulty,
    );
    const noisyNet = applyNoise(evalRes.netValue, difficulty.valuationNoise * 0.6, rng);
    rng = noisyNet.rng;

    const requiredSurplus = computeTradeRequiredSurplus(evalRes, profile);

    const action: GameAction =
      noisyNet.value >= requiredSurplus ? { type: 'accept_trade' } : { type: 'reject_trade' };
    return { action, rng, memory };
  }

  // 3. Pha đấu giá
  if (state.phase === 'auction' && state.pendingAuction) {
    const auction = state.pendingAuction;
    const minBid = auction.highestBid + GAME_RULES.auctionMinIncrement;
    if (
      (state.tacticsEnabled && player.deferredDebt !== null) ||
      player.cash < minBid
    ) {
      return { action: { type: 'pass_bid' }, rng, memory };
    }

    const valuation = evaluateTileValue(state, playerId, auction.tileIndex, profile, difficulty);
    const noisyVal = applyNoise(valuation.estimatedValue, difficulty.valuationNoise, rng);
    rng = noisyVal.rng;

    const hardCap = Math.round(valuation.basePrice * AI_TUNING.auctionHardCapMultiplier);
    let maxBid = roundMoney(noisyVal.value * profile.auctionAggression);
    maxBid = Math.min(maxBid, hardCap);

    // Chặn ô đối thủ sắp đủ bộ: không trả vượt thiệt hại nếu để đối thủ đủ nhóm,
    // và luôn giữ đủ quỹ dự phòng an toàn
    const isBlockOnly = valuation.blocksOpponentMonopoly && !valuation.completesOwnMonopoly;
    if (isBlockOnly) {
      const blockDamage = estimateBlockDamage(state, playerId, auction.tileIndex);
      if (blockDamage > 0) {
        maxBid = Math.min(maxBid, blockDamage);
      }
    }

    if (config.difficulty === 'hard' && valuation.completesOwnMonopoly) {
      // Mức Khó: ô giúp chính mình đủ nhóm được trả cao hơn, miễn vẫn giữ đủ quỹ dự phòng.
      const ownMonopolyCap = Math.min(hardCap, roundMoney(valuation.basePrice * 2.25));
      maxBid = Math.max(maxBid, ownMonopolyCap);
    }

    const maxAffordable =
      isBlockOnly || (config.difficulty === 'hard' && valuation.completesOwnMonopoly)
        ? Math.max(0, player.cash - reserveCash)
        : valuation.completesOwnMonopoly
          ? Math.max(0, player.cash - Math.round(reserveCash * 0.25))
          : config.difficulty === 'hard'
            ? Math.max(0, player.cash - Math.round(reserveCash * 0.45))
            : Math.max(0, player.cash - Math.round(reserveCash * 0.65));

    maxBid = Math.min(maxBid, maxAffordable);

    if (minBid > maxBid) {
      return { action: { type: 'pass_bid' }, rng, memory };
    }

    const stepPick = nextInt(rng, AI_TUNING.auctionStepMin, AI_TUNING.auctionStepMax);
    rng = stepPick.rng;
    const bidAmount = Math.min(maxBid, Math.max(minBid, auction.highestBid + stepPick.value));

    return {
      action: ensureValidAction(
        state,
        playerId,
        { type: 'place_bid', amount: bidAmount },
        { type: 'place_bid', amount: minBid },
      ),
      rng,
      memory,
    };
  }

  // 4. Pha quyết định mua đất trống
  if (state.phase === 'buy_decision' && state.pendingBuyTileIndex !== null) {
    const tileIndex = state.pendingBuyTileIndex;
    const tile = getTile(tileIndex);
    if (!isPurchasableTile(tile) || (state.tacticsEnabled && player.deferredDebt !== null)) {
      return { action: { type: 'decline_property' }, rng, memory };
    }

    if (player.skillId === 'co_sau') {
      const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
      rng = skillCheck.rng;
      if (skillCheck.useSkill) {
        return { action: { type: 'use_active_skill' }, rng, memory };
      }
    }

    const priceInfo = getEffectivePurchasePrice(state, playerId, tileIndex);
    if (player.cash < priceInfo.finalPrice) {
      return { action: { type: 'decline_property' }, rng, memory };
    }

    const valuation = evaluateTileValue(state, playerId, tileIndex, profile, difficulty);
    const noisyVal = applyNoise(valuation.estimatedValue, difficulty.valuationNoise, rng);
    rng = noisyVal.rng;

    const effectivePrice = priceInfo.finalPrice;
    const cashAfter = player.cash - effectivePrice;
    const worthBuying =
      config.difficulty === 'hard'
        ? noisyVal.value >= effectivePrice * Math.min(profile.buyValueRatio, 0.72)
        : noisyVal.value >= effectivePrice * profile.buyValueRatio;
    const safeCash =
      config.difficulty === 'hard'
        ? cashAfter >= Math.min(reserveCash * 0.35, 90) ||
          valuation.completesOwnMonopoly ||
          valuation.blocksOpponentMonopoly
        : cashAfter >= reserveCash * 0.45 ||
          valuation.completesOwnMonopoly ||
          valuation.blocksOpponentMonopoly ||
          cashAfter >= 120;

    // Anh Bảy Liều và Cô Sáu rất ít khi bỏ đất trống khi còn tiền an toàn
    if (worthBuying && safeCash) {
      return { action: { type: 'buy_property' }, rng, memory };
    }
    return { action: { type: 'decline_property' }, rng, memory };
  }

  // 5. Pha trước khi đổ xúc xắc
  if (state.phase === 'pre_roll') {
    if (player.deferredDebt && validatePayDeferredDebt(state, playerId).ok) {
      const dd = player.deferredDebt;
      const urgent = state.round >= dd.dueRound - 1;
      const comfortable = player.cash >= dd.amount + Math.round(reserveCash * 0.5);
      if (urgent || comfortable || config.difficulty === 'hard') {
        return { action: { type: 'pay_deferred_debt' }, rng, memory };
      }
    }

    if (player.skillId === 'chu_tu') {
      const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
      rng = skillCheck.rng;
      if (skillCheck.useSkill) {
        return { action: { type: 'use_active_skill' }, rng, memory };
      }
    }

    if (player.inJail) {
      const unownedRatio = countUnownedPurchasableTiles(state).ratio;
      const boardDanger = estimateDangerRentAhead(state, playerId, 12);
      const shouldStayInJail =
        difficulty.useStrategicJail &&
        unownedRatio < AI_TUNING.earlyGameUnownedRatio &&
        boardDanger.maxRentAhead >= profile.preferredJailStayDangerRent;

      if (!shouldStayInJail) {
        if (player.skillId === 'anh_bay') {
          const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
          rng = skillCheck.rng;
          if (skillCheck.useSkill) {
            return { action: { type: 'use_active_skill' }, rng, memory };
          }
        }
        if (player.jailFreeCards.length > 0) {
          return { action: { type: 'use_jail_card' }, rng, memory };
        }
        if (player.cash >= GAME_RULES.jailBail + Math.round(reserveCash * 0.5)) {
          return { action: { type: 'pay_jail_bail' }, rng, memory };
        }
      }
    }

    if (memory.actionsTaken < AI_TUNING.maxManagementActionsPerTurn) {
      if (state.tacticsEnabled && player.tacticCards.length > 0) {
        const activeCardAct = pickAiActiveTacticAction(state, playerId, config, reserveCash, true);
        if (activeCardAct && validateAction(state, playerId, activeCardAct).ok) {
          memory.actionsTaken += 1;
          return { action: activeCardAct, rng, memory };
        }
      }

      const buildAct = chooseBuildAction(state, playerId, config, reserveCash);
      if (buildAct && validateAction(state, playerId, buildAct).ok) {
        memory.actionsTaken += 1;
        return { action: buildAct, rng, memory };
      }

      const unmortAct = chooseUnmortgageAction(state, playerId, reserveCash, memory);
      if (unmortAct && validateAction(state, playerId, unmortAct).ok) {
        memory.actionsTaken += 1;
        if (unmortAct.type === 'unmortgage_property') {
          memory.unmortgagedTiles.add(unmortAct.tileIndex);
        }
        return { action: unmortAct, rng, memory };
      }
    }

    if (player.skillId === 'player_main' && !player.inJail) {
      const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
      rng = skillCheck.rng;
      if (skillCheck.useSkill) {
        return { action: { type: 'use_active_skill' }, rng, memory };
      }
    }

    return { action: { type: 'roll_dice' }, rng, memory };
  }

  // 6. Pha sau khi đi xong
  if (state.phase === 'post_roll') {
    if (player.deferredDebt && validatePayDeferredDebt(state, playerId).ok) {
      const dd = player.deferredDebt;
      const urgent = state.round >= dd.dueRound - 1;
      const comfortable = player.cash >= dd.amount + Math.round(reserveCash * 0.5);
      if (urgent || comfortable || config.difficulty === 'hard') {
        return { action: { type: 'pay_deferred_debt' }, rng, memory };
      }
    }

    if (player.skillId === 'chu_tu') {
      const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
      rng = skillCheck.rng;
      if (skillCheck.useSkill) {
        return { action: { type: 'use_active_skill' }, rng, memory };
      }
    }

    if (memory.actionsTaken < AI_TUNING.maxManagementActionsPerTurn) {
      if (state.tacticsEnabled && player.tacticCards.length > 0) {
        const activeCardAct = pickAiActiveTacticAction(state, playerId, config, reserveCash, false);
        if (activeCardAct && validateAction(state, playerId, activeCardAct).ok) {
          memory.actionsTaken += 1;
          return { action: activeCardAct, rng, memory };
        }
      }

      const buildAct = chooseBuildAction(state, playerId, config, reserveCash);
      if (buildAct && validateAction(state, playerId, buildAct).ok) {
        memory.actionsTaken += 1;
        return { action: buildAct, rng, memory };
      }

      const mortBuildAct = chooseMortgageToBuildAction(state, playerId, config, reserveCash, memory);
      if (mortBuildAct && validateAction(state, playerId, mortBuildAct).ok) {
        memory.actionsTaken += 1;
        if (mortBuildAct.type === 'mortgage_property') {
          memory.mortgagedTiles.add(mortBuildAct.tileIndex);
        }
        return { action: mortBuildAct, rng, memory };
      }

      const unmortAct = chooseUnmortgageAction(state, playerId, reserveCash, memory);
      if (unmortAct && validateAction(state, playerId, unmortAct).ok) {
        memory.actionsTaken += 1;
        if (unmortAct.type === 'unmortgage_property') {
          memory.unmortgagedTiles.add(unmortAct.tileIndex);
        }
        return { action: unmortAct, rng, memory };
      }

      const tradeTry = tryBuildStrategicTradeProposal(
        state,
        playerId,
        config,
        reserveCash,
        memory,
        rng,
      );
      rng = tradeTry.rng;
      if (tradeTry.action && tradeTry.action.type === 'propose_trade') {
        memory.actionsTaken += 1;
        memory.tradeProposals += 1;
        const targetTile = tradeTry.action.offer.requestTileIndices[0];
        memory.proposedTradeKeys.add(`${tradeTry.action.offer.toPlayerId}:${targetTile}`);
        return { action: tradeTry.action, rng, memory };
      }
    }

    if (state.extraRollEarned) {
      return { action: { type: 'roll_dice' }, rng, memory };
    }
    if (player.skillId === 'anh_bay') {
      const skillCheck = considerActiveSkill(state, playerId, config, reserveCash, rng);
      rng = skillCheck.rng;
      if (skillCheck.useSkill) {
        return { action: { type: 'use_active_skill' }, rng, memory };
      }
    }
    return { action: { type: 'end_turn' }, rng, memory };
  }

  return { action: { type: 'end_turn' }, rng, memory };
}

const CLOSE_TRADE_THRESHOLD_RATIO = 0.85;

function computeTradeRequiredSurplus(
  evalRes: ReturnType<typeof evaluateTradeNetValue>,
  profile: (typeof AI_PROFILES)[AiPersonalityId],
): number {
  let requiredSurplus = evalRes.totalGrossValue * (profile.tradeAcceptThreshold - 1);
  if (evalRes.gainedMonopoly && evalRes.lostMonopolyToOpponent) {
    // Kèo đôi bên cùng đủ bộ: ưu tiên xét giá trị ròng để tránh khóa chết ván đấu
    requiredSurplus *= 0.5;
  } else {
    if (evalRes.gainedMonopoly) {
      requiredSurplus -= 65 * profile.monopolyCompletionWeight;
    }
    if (evalRes.lostMonopolyToOpponent) {
      requiredSurplus += 55 * profile.opponentBlockWeight;
    }
  }
  return requiredSurplus;
}

export interface AiTradeFeedback {
  accepted: boolean;
  closeness: 'accepted' | 'close' | 'far';
  hint: string;
}

/**
 * Phản hồi minh bạch khi AI xét một đề nghị đổi đất từ người chơi.
 * Dùng đúng công thức và ngưỡng AI đồng ý (không gian lận): chỉ "gần được" khi đạt >= 85% ngưỡng.
 * Nếu AI từ chối vì lý do chiến lược (sợ đối thủ đủ nhóm / đang dẫn đầu) thì không gợi ý thêm tiền.
 */
export function evaluateAiTradeFeedback(
  state: GameState,
  aiPlayerId: number,
  offer: TradeOffer,
  config: AiAgentConfig,
): AiTradeFeedback {
  const profile = AI_PROFILES[config.personality];
  const difficulty = AI_DIFFICULTIES[config.difficulty];

  if (config.difficulty === 'hard') {
    const check = evaluateHardTradeEligibility(state, aiPlayerId, offer);
    if (check.allowed) {
      return {
        accepted: true,
        closeness: 'accepted',
        hint: 'Kèo hợp lý, đồng ý chốt luôn!',
      };
    }
    const partnerId = offer.toPlayerId === aiPlayerId ? offer.fromPlayerId : offer.toPlayerId;
    const partnerIsLeader = isNetWorthLeader(state, partnerId);
    const blockedByMonopoly = check.adv.partnerGainsMonopoly && !check.adv.iGainMonopoly;
    const blockedByLeader = partnerIsLeader && check.adv.relativeAdvantage < 0;

    // Tính ngưỡng giá trị đầu vào tối thiểu để AI đồng ý (myGain >= 0 và với người dẫn đầu: relativeAdvantage >= 0)
    const gainShortfall = Math.max(0, -check.adv.myGain);
    const leaderShortfall = partnerIsLeader ? Math.max(0, -check.adv.relativeAdvantage / 2) : 0;
    const requiredIncoming = check.adv.myInVal + Math.max(gainShortfall, leaderShortfall);
    const ratio = requiredIncoming > 0 ? check.adv.myInVal / requiredIncoming : 0;
    const isClose = ratio >= CLOSE_TRADE_THRESHOLD_RATIO;

    if (blockedByMonopoly) {
      return {
        accepted: false,
        closeness: isClose ? 'close' : 'far',
        hint: isClose
          ? 'Gần được rồi! Nhưng AI ngại để bạn đủ nhóm màu, thử đổi kèm ô giúp AI cân bằng nhóm.'
          : 'Còn xa! Kèo này giúp bạn đủ nhóm màu nên AI ngại nhả.',
      };
    }
    if (blockedByLeader) {
      return {
        accepted: false,
        closeness: isClose ? 'close' : 'far',
        hint: isClose
          ? 'Gần được rồi! Nhưng bạn đang dẫn đầu nên AI ngại kèo giúp bạn lợi thế hơn.'
          : 'Còn xa! Bạn đang dẫn đầu nên AI ngại kèo giúp bạn lợi thế hơn.',
      };
    }
    return {
      accepted: false,
      closeness: isClose ? 'close' : 'far',
      hint: isClose
        ? 'Gần được rồi! Thử tăng nhẹ phần tiền hoặc thêm một ô phụ là có thể chốt.'
        : 'Còn xa! Đề nghị hiện tại còn chênh khá nhiều so với mong muốn của AI.',
    };
  }

  const evalRes = evaluateTradeNetValue(state, aiPlayerId, offer, profile, difficulty);
  const requiredSurplus = computeTradeRequiredSurplus(evalRes, profile);

  const gap = requiredSurplus - evalRes.netValue;
  if (gap <= 0) {
    return { accepted: true, closeness: 'accepted', hint: 'Kèo ổn đó, chốt liền!' };
  }

  const requiredIncoming = evalRes.outgoingValue + requiredSurplus;
  const ratio = requiredIncoming > 0 ? evalRes.incomingValue / requiredIncoming : 0;
  const isClose = ratio >= CLOSE_TRADE_THRESHOLD_RATIO;
  const blockedByMonopoly = evalRes.lostMonopolyToOpponent && !evalRes.gainedMonopoly;

  if (blockedByMonopoly) {
    return {
      accepted: false,
      closeness: isClose ? 'close' : 'far',
      hint: isClose
        ? 'Gần được rồi! Nhưng AI ngại để bạn đủ nhóm màu, thử đổi kèm ô giúp AI cân bằng nhóm.'
        : 'Còn xa! Kèo này giúp bạn đủ nhóm màu nên AI ngại nhả.',
    };
  }

  if (isClose) {
    return {
      accepted: false,
      closeness: 'close',
      hint: 'Gần được rồi! Nhích thêm chút tiền hoặc thêm ô phụ là có thể chốt được.',
    };
  }

  return {
    accepted: false,
    closeness: 'far',
    hint: 'Còn xa! Đề nghị hiện tại còn chênh khá nhiều so với mong muốn của AI.',
  };
}

function pickAiActiveTacticAction(
  state: GameState,
  playerId: number,
  config: AiAgentConfig,
  reserveCash: number,
  isPreRoll: boolean,
): GameAction | null {
  const player = state.players[playerId];
  if (!player || player.bankrupt) return null;
  const profile = AI_PROFILES[config.personality];
  const difficulty = AI_DIFFICULTIES[config.difficulty];

  // 1. Vàng: Lấy 1 ô đất trống bất kỳ miễn phí -> chọn ô giá trị chiến lược cao nhất
  if (player.tacticCards.includes('free_land') && !player.deferredDebt) {
    let bestTile: number | null = null;
    let bestScore = -1;
    for (const tile of BOARD_TILES) {
      if (!isPurchasableTile(tile)) continue;
      if (state.properties[tile.index]?.ownerId !== null) continue;
      const val = evaluateTileValue(state, playerId, tile.index, profile, difficulty);
      if (val.estimatedValue > bestScore) {
        bestScore = val.estimatedValue;
        bestTile = tile.index;
      }
    }
    if (bestTile !== null) {
      return { type: 'use_tactic_free_land', tileIndex: bestTile };
    }
  }

  // 2. Đỏ: Xây 1 nhà miễn phí -> chọn ô hợp lệ có giá xây đắt nhất (tiết kiệm tối đa)
  if (player.tacticCards.includes('free_house') && !player.deferredDebt) {
    let bestTile: number | null = null;
    let bestBuildPrice = -1;
    for (const tile of BOARD_TILES) {
      if (!isPropertyTile(tile)) continue;
      if (!canBuildOnTile(state, playerId, tile.index).ok) continue;
      const cost = getEffectiveBuildCost(state, playerId, tile.index);
      if (cost > bestBuildPrice) {
        bestBuildPrice = cost;
        bestTile = tile.index;
      }
    }
    if (bestTile !== null) {
      return { type: 'use_tactic_free_house', tileIndex: bestTile };
    }
  }

  // 3. Tím: Nhận 100 tr -> dùng ngay khi tiền mặt dưới quỹ dự phòng hoặc giữ đầy 3 thẻ
  if (player.tacticCards.includes('instant_cash_100')) {
    if (
      player.cash < reserveCash + 180 ||
      player.tacticCards.length >= TACTIC_RULES.maxCards ||
      config.difficulty === 'easy'
    ) {
      return { type: 'use_tactic_instant_cash' };
    }
  }

  // 4. Đỏ: Tự chọn tổng xúc xắc (chỉ ở pre_roll khi không kẹt xe) -> chọn bước 2..12 tối ưu
  if (isPreRoll && !player.inJail && player.tacticCards.includes('choose_dice')) {
    let bestTotal: number | null = null;
    let bestScore = -1e9;
    for (let total = 2; total <= 12; total += 1) {
      const targetPos = (player.position + total) % GAME_RULES.boardSize;
      const wrapsGo = player.position + total >= GAME_RULES.boardSize;
      const tile = getTile(targetPos);
      let score = wrapsGo ? 220 : 0;
      if (tile.kind === 'go_to_jail') {
        score -= 500;
      } else if (tile.kind === 'tax') {
        score -= player.tacticCards.includes('tax_free') ? 0 : getEffectiveTaxAmount(state, playerId, tile.amount);
      } else if (isPurchasableTile(tile)) {
        const prop = state.properties[targetPos];
        if (prop.ownerId === null && !player.deferredDebt) {
          const price = getEffectivePurchasePrice(state, playerId, targetPos).finalPrice;
          if (player.cash >= price) {
            const val = evaluateTileValue(state, playerId, targetPos, profile, difficulty);
            score += Math.max(80, val.estimatedValue - price * 0.5);
          }
        } else if (prop.ownerId !== null && prop.ownerId !== playerId && !prop.mortgaged) {
          score -= calculateRent(state, targetPos, total, { payerId: playerId });
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestTotal = total;
      }
    }
    if (bestTotal !== null && bestScore > 80) {
      return { type: 'use_tactic_choose_dice', total: bestTotal };
    }
  }

  // 5. Hồng: Đi tới bến bất kỳ -> chọn bến trống mua được hoặc bến của mình (ưu tiên qua Xuất phát)
  if (!player.inJail && player.tacticCards.includes('go_to_station')) {
    const stations = getStationTiles();
    let bestStation: number | null = null;
    let bestScore = 30;
    for (const st of stations) {
      if (st.index === player.position) continue;
      const prop = state.properties[st.index];
      const wrapsGo = st.index < player.position;
      let score = wrapsGo ? 200 : 0;
      if (prop.ownerId === null && !player.deferredDebt) {
        const price = getEffectivePurchasePrice(state, playerId, st.index).finalPrice;
        if (player.cash >= price) {
          score += 140;
        }
      } else if (prop.ownerId === playerId) {
        score += 15;
      } else if (!prop.mortgaged) {
        score -= calculateRent(state, st.index, 7, { payerId: playerId });
      }
      if (score > bestScore) {
        bestScore = score;
        bestStation = st.index;
      }
    }
    if (bestStation !== null) {
      return { type: 'use_tactic_go_to_station', tileIndex: bestStation };
    }
  }

  return null;
}
