import {
  AI_TUNING,
  BOARD_TILES,
  GAME_RULES,
  TILE_LANDING_PROBABILITIES,
  type AiDifficultyConfig,
  type AiPersonalityProfile,
  type PropertyGroupId,
} from '../data';
import {
  calculateRent,
  countOwnedInGroup,
  countOwnedStations,
  countOwnedUtilities,
  getBuildingLevel,
  getEffectiveTaxAmount,
  getMortgageValue,
  getPropertyGroupTiles,
  getTile,
  isPropertyTile,
  isPurchasableTile,
  ownsFullGroup,
  roundMoney,
  type GameState,
  type TradeOffer,
} from '../core';

/** Xác suất chính xác khi đổ 2 xúc xắc 6 mặt. */
const TWO_DICE_PROBS: Record<number, number> = {
  2: 1 / 36,
  3: 2 / 36,
  4: 3 / 36,
  5: 4 / 36,
  6: 5 / 36,
  7: 6 / 36,
  8: 5 / 36,
  9: 4 / 36,
  10: 3 / 36,
  11: 2 / 36,
  12: 1 / 36,
};

export function getTwoDiceProbability(sum: number): number {
  return TWO_DICE_PROBS[sum] ?? 0;
}

export function getTileLandingProbability(tileIndex: number): number {
  return TILE_LANDING_PROBABILITIES[tileIndex] ?? 0.025;
}

export function countUnownedPurchasableTiles(state: GameState): {
  unowned: number;
  total: number;
  ratio: number;
} {
  let unowned = 0;
  let total = 0;
  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    total += 1;
    if (state.properties[tile.index]?.ownerId === null) {
      unowned += 1;
    }
  }
  return { unowned, total, ratio: total > 0 ? unowned / total : 0 };
}

export interface DangerRentEstimate {
  /** Tiền thuê cao nhất trên các ô phía trước trong tầm xúc xắc */
  maxRentAhead: number;
  /** Tiền thuê kỳ vọng cho 1 lần đổ xúc xắc tiếp theo */
  expectedRentNextRoll: number;
}

/**
 * Ước lượng rủi ro tiền thuê nguy hiểm nhất phía trước dựa trên trạng thái công khai của bàn cờ.
 * Không đọc RNG ván đấu hay thẻ úp.
 */
export function estimateDangerRentAhead(
  state: GameState,
  playerId: number,
  lookaheadSteps: number,
): DangerRentEstimate {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) {
    return { maxRentAhead: 0, expectedRentNextRoll: 0 };
  }

  let maxRentAhead = 0;
  let expectedRentNextRoll = 0;

  const clampedSteps = Math.max(2, Math.min(12, Math.floor(lookaheadSteps)));
  for (let steps = 2; steps <= clampedSteps; steps += 1) {
    const targetIdx = (player.position + steps) % GAME_RULES.boardSize;
    const tile = getTile(targetIdx);
    let cost = 0;

    if (tile.kind === 'tax') {
      cost = getEffectiveTaxAmount(state, playerId, tile.amount);
    } else if (isPurchasableTile(tile)) {
      const prop = state.properties[targetIdx];
      if (prop && prop.ownerId !== null && prop.ownerId !== playerId && !prop.mortgaged) {
        cost = calculateRent(state, targetIdx, steps, { payerId: playerId });
      }
    }

    if (cost > maxRentAhead) {
      maxRentAhead = cost;
    }
    expectedRentNextRoll += cost * getTwoDiceProbability(steps);
  }

  return {
    maxRentAhead: roundMoney(maxRentAhead),
    expectedRentNextRoll: roundMoney(expectedRentNextRoll),
  };
}

/**
 * Tính quỹ tiền mặt dự phòng AI nên giữ theo tính cách, độ khó và tiền thuê nguy hiểm phía trước.
 */
export function computeReserveCash(
  state: GameState,
  playerId: number,
  profile: AiPersonalityProfile,
  difficulty: AiDifficultyConfig,
): number {
  const danger = estimateDangerRentAhead(state, playerId, difficulty.lookaheadSteps);
  const dangerBuffer =
    (danger.maxRentAhead * 0.45 + danger.expectedRentNextRoll * 1.4) *
    difficulty.dangerLookaheadWeight;
  const base = profile.baseReserveCash;
  const scaled = (base + dangerBuffer) * profile.reserveMultiplier;
  // Giai đoạn đầu còn nhiều ô trống thì không giữ quá chặt để AI còn mua đất
  const unownedRatio = countUnownedPurchasableTiles(state).ratio;
  const earlyRelax = unownedRatio > 0.6 ? 0.72 : unownedRatio > 0.35 ? 0.88 : 1.0;
  return roundMoney(Math.max(40, Math.min(900, scaled * earlyRelax)));
}

/**
 * Đếm số lượng ô đối thủ đang sở hữu nhiều nhất trong một nhóm màu (không tính bản thân).
 */
export function getMaxOpponentOwnedInGroup(
  state: GameState,
  playerId: number,
  groupId: PropertyGroupId,
): { opponentId: number | null; count: number; total: number } {
  const tiles = getPropertyGroupTiles(groupId);
  let bestOwner: number | null = null;
  let bestCount = 0;

  for (const player of state.players) {
    if (player.bankrupt || player.id === playerId) continue;
    const count = countOwnedInGroup(state, player.id, groupId);
    if (count > bestCount) {
      bestCount = count;
      bestOwner = player.id;
    }
  }
  return { opponentId: bestOwner, count: bestCount, total: tiles.length };
}

export interface TileValuationBreakdown {
  basePrice: number;
  estimatedValue: number;
  landingProb: number;
  paybackScore: number;
  monopolyBonus: number;
  blockBonus: number;
  completesOwnMonopoly: boolean;
  blocksOpponentMonopoly: boolean;
}

/**
 * Định giá một ô bất động sản cho người chơi theo:
 * - xác suất dừng ô
 * - thời gian hoàn vốn (ROI)
 * - khả năng hoàn tất nhóm màu
 * - nguy cơ giúp đối thủ đủ nhóm nếu bỏ qua
 * - hệ số tính cách & độ khó
 */
export function evaluateTileValue(
  state: GameState,
  playerId: number,
  tileIndex: number,
  profile: AiPersonalityProfile,
  difficulty: AiDifficultyConfig,
  options?: { assumeOwned?: boolean },
): TileValuationBreakdown {
  const tile = getTile(tileIndex);
  if (!isPurchasableTile(tile)) {
    return {
      basePrice: 0,
      estimatedValue: 0,
      landingProb: getTileLandingProbability(tileIndex),
      paybackScore: 0,
      monopolyBonus: 0,
      blockBonus: 0,
      completesOwnMonopoly: false,
      blocksOpponentMonopoly: false,
    };
  }

  const basePrice = tile.price;
  const landingProb = getTileLandingProbability(tileIndex);
  const aliveOpponents = Math.max(
    1,
    state.players.filter((p) => !p.bankrupt && p.id !== playerId).length,
  );
  const assumedOwned = options?.assumeOwned === true;

  let weight = profile.propertyWeight;
  let expectedRentPerVisit = 0;
  let monopolyBonus = 0;
  let blockBonus = 0;
  let completesOwnMonopoly = false;
  let blocksOpponentMonopoly = false;

  if (tile.kind === 'property') {
    const groupTiles = getPropertyGroupTiles(tile.group);
    const groupSize = groupTiles.length;
    const rawMyOwned = countOwnedInGroup(state, playerId, tile.group);
    const myOwnedExcludingThis =
      assumedOwned && state.properties[tileIndex]?.ownerId === playerId
        ? Math.max(0, rawMyOwned - 1)
        : rawMyOwned;

    const oppInfo = getMaxOpponentOwnedInGroup(state, playerId, tile.group);
    const anyOpponentHolds = groupTiles.some((t) => {
      const ownerId = state.properties[t.index]?.ownerId;
      return ownerId !== null && ownerId !== playerId;
    });

    if (myOwnedExcludingThis === groupSize - 1) {
      completesOwnMonopoly = true;
      monopolyBonus = AI_TUNING.completeMonopolyBonus * profile.monopolyCompletionWeight;
      // Khi đủ bộ có thể xây nhà (lấy kỳ vọng 2 nhà làm mốc trung bình hoàn vốn)
      expectedRentPerVisit = tile.rents[2];
    } else if (myOwnedExcludingThis > 0) {
      const contestPenalty = anyOpponentHolds ? 0.55 : 1;
      monopolyBonus =
        AI_TUNING.partialGroupBonusPerOwned *
        myOwnedExcludingThis *
        profile.monopolyCompletionWeight *
        contestPenalty;
      expectedRentPerVisit = anyOpponentHolds ? tile.rents[0] : (tile.rents[0] * 2 + tile.rents[1]) / 3;
    } else {
      expectedRentPerVisit = anyOpponentHolds ? tile.rents[0] : tile.rents[0] * 1.4;
    }

    if (oppInfo.count === groupSize - 1 && myOwnedExcludingThis === 0) {
      blocksOpponentMonopoly = true;
      blockBonus =
        AI_TUNING.blockOpponentMonopolyBonus *
        profile.opponentBlockWeight *
        difficulty.blockAwareness;
    } else if (oppInfo.count >= 1 && groupSize === 3 && myOwnedExcludingThis === 0) {
      blockBonus =
        AI_TUNING.blockOpponentMonopolyBonus *
        0.35 *
        profile.opponentBlockWeight *
        difficulty.blockAwareness;
    }
  } else if (tile.kind === 'station') {
    weight = profile.stationWeight;
    const rawOwned = countOwnedStations(state, playerId);
    const otherOwned =
      assumedOwned && state.properties[tileIndex]?.ownerId === playerId
        ? Math.max(0, rawOwned - 1)
        : rawOwned;
    const projectedCount = Math.min(4, otherOwned + 1);
    expectedRentPerVisit = GAME_RULES.stationRents[projectedCount - 1];
    monopolyBonus = otherOwned * 0.24 * profile.stationWeight;

    let maxOppStations = 0;
    for (const p of state.players) {
      if (p.bankrupt || p.id === playerId) continue;
      maxOppStations = Math.max(maxOppStations, countOwnedStations(state, p.id));
    }
    if (maxOppStations >= 2) {
      blockBonus =
        AI_TUNING.blockOpponentStationBonus *
        (maxOppStations === 3 ? 1.8 : 1) *
        profile.opponentBlockWeight *
        difficulty.blockAwareness;
    }
  } else if (tile.kind === 'utility') {
    weight = profile.utilityWeight;
    const rawOwned = countOwnedUtilities(state, playerId);
    const otherOwned =
      assumedOwned && state.properties[tileIndex]?.ownerId === playerId
        ? Math.max(0, rawOwned - 1)
        : rawOwned;
    const mult = otherOwned >= 1 ? GAME_RULES.utilityMultipliers[1] : GAME_RULES.utilityMultipliers[0];
    expectedRentPerVisit = 7 * mult;
    if (otherOwned >= 1) {
      monopolyBonus = 0.28 * profile.utilityWeight;
    }
  }

  // Thời gian hoàn vốn (số vòng thu đủ tiền) quy đổi sang hệ số ROI quanh mốc chuẩn
  const expectedIncomeOverWindow =
    expectedRentPerVisit *
    landingProb *
    AI_TUNING.expectedRollsPerTurn *
    aliveOpponents *
    AI_TUNING.targetPaybackRounds;
  const roiRatio = Math.min(2.1, Math.max(0.45, expectedIncomeOverWindow / Math.max(1, basePrice)));

  // Hệ số xác suất dừng ô chuẩn hóa quanh mức trung bình ~0.0256
  const probFactor = Math.min(1.32, Math.max(0.75, landingProb / 0.0256));

  const valueMultiplier = (0.58 + 0.42 * roiRatio) * probFactor * weight * (1 + monopolyBonus + blockBonus);
  // Giảm nhẹ nếu ô đang thế chấp khi định giá sở hữu
  const prop = state.properties[tileIndex];
  const mortgagePenalty =
    assumedOwned && prop?.mortgaged ? getMortgageValue(tileIndex) * 0.15 : 0;

  const estimatedValue = roundMoney(Math.max(10, basePrice * valueMultiplier - mortgagePenalty));

  return {
    basePrice,
    estimatedValue,
    landingProb,
    paybackScore: roundMoney(roiRatio * 100) / 100,
    monopolyBonus: roundMoney(monopolyBonus * 100) / 100,
    blockBonus: roundMoney(blockBonus * 100) / 100,
    completesOwnMonopoly,
    blocksOpponentMonopoly,
  };
}

/**
 * Đánh giá điểm ưu tiên khi xây thêm 1 nhà/cao ốc ở ô `tileIndex` (dựa trên hiệu quả tiền thuê tăng thêm / chi phí xây).
 */
export function evaluateBuildPriority(
  state: GameState,
  playerId: number,
  tileIndex: number,
  profile: AiPersonalityProfile,
): number {
  const tile = getTile(tileIndex);
  if (!isPropertyTile(tile)) return 0;
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== playerId) return 0;

  const level = getBuildingLevel(prop);
  if (level >= GAME_RULES.maxHousesPerProperty + 1) return 0;

  const currentRent = level === 0 ? tile.rents[0] * GAME_RULES.monopolyUnbuiltRentMultiplier : tile.rents[level];
  const nextRent = tile.rents[level + 1];
  const marginalRent = nextRent - currentRent;
  const landingProb = getTileLandingProbability(tileIndex);

  // Mức 3 nhà có cú nhảy tiền thuê mạnh nhất -> ưu tiên lên nhanh
  const sweetSpotBonus = level === 2 ? 1.35 : level === 1 ? 1.18 : level === 0 ? 1.1 : 0.92;
  const score =
    (marginalRent / Math.max(1, tile.housePrice)) *
    (landingProb / 0.0256) *
    sweetSpotBonus *
    profile.propertyWeight;
  return score;
}

/**
 * Ước lượng thiệt hại kỳ vọng đối với `playerId` nếu đối thủ hoàn tất nhóm màu chứa `tileIndex`
 * (hoặc thêm bến xe khi đã có ≥2 trạm). Chỉ dựa vào trạng thái công khai trên bàn cờ.
 */
export function estimateBlockDamage(
  state: GameState,
  playerId: number,
  tileIndex: number,
): number {
  const tile = getTile(tileIndex);
  if (!isPurchasableTile(tile)) return 0;

  if (tile.kind === 'property') {
    const oppInfo = getMaxOpponentOwnedInGroup(state, playerId, tile.group);
    if (oppInfo.opponentId === null || oppInfo.count < oppInfo.total - 1) {
      return 0;
    }
    const opponent = state.players.find((p) => p.id === oppInfo.opponentId);
    const oppCash = opponent?.cash ?? 0;
    const groupTiles = getPropertyGroupTiles(tile.group);
    // Ước lượng số nhà đối thủ có thể xây trên nhóm màu này (mức nguy hiểm thực tế 2..3 nhà)
    const affordableLevel = Math.min(
      3,
      Math.max(2, Math.floor(oppCash / Math.max(1, groupTiles.length * tile.housePrice))),
    );
    let expectedExtraRentPerCycle = 0;
    for (const gTile of groupTiles) {
      const lp = getTileLandingProbability(gTile.index);
      const deltaRent = gTile.rents[affordableLevel] - gTile.rents[0];
      expectedExtraRentPerCycle += lp * Math.max(0, deltaRent);
    }
    // Chu kỳ ~22 lượt đổ xúc xắc (không gian lận, chỉ dựa vào xác suất dừng ô công khai)
    const damage = expectedExtraRentPerCycle * 22 * AI_TUNING.expectedRollsPerTurn;
    return roundMoney(Math.max(0, Math.min(tile.price * 1.45, damage)));
  }

  if (tile.kind === 'station') {
    let maxOppStations = 0;
    for (const p of state.players) {
      if (p.bankrupt || p.id === playerId) continue;
      maxOppStations = Math.max(maxOppStations, countOwnedStations(state, p.id));
    }
    if (maxOppStations < 2) return 0;
    const curRent = GAME_RULES.stationRents[Math.min(4, maxOppStations) - 1];
    const nextRent = GAME_RULES.stationRents[Math.min(4, maxOppStations + 1) - 1];
    const delta = nextRent - curRent;
    return roundMoney(Math.max(0, delta * (maxOppStations + 1) * 0.65));
  }

  return 0;
}

/**
 * Ước lượng giá trị nội tại của một ô đất đứng riêng dưới góc nhìn khách quan của một người chơi
 * (dùng cho phép so sánh lợi ích ròng đối xứng khi mức Khó xét đổi đất).
 */
function estimateStrategicTileWorth(
  state: GameState,
  ownerId: number,
  tileIndex: number,
  cashAfterTrade: number,
  assumeAlreadyOwned: boolean,
): { worth: number; completesMonopoly: boolean } {
  const tile = getTile(tileIndex);
  if (!isPurchasableTile(tile)) return { worth: 0, completesMonopoly: false };

  const prop = state.properties[tileIndex];
  const mortgageCost = prop?.mortgaged ? getMortgageValue(tileIndex) * 1.1 : 0;
  const landingProb = getTileLandingProbability(tileIndex);
  const probFactor = Math.min(1.28, Math.max(0.78, landingProb / 0.0256));

  let baseWorth = tile.price * probFactor;
  let completesMonopoly = false;

  if (tile.kind === 'property') {
    const groupTiles = getPropertyGroupTiles(tile.group);
    const rawOwned = countOwnedInGroup(state, ownerId, tile.group);
    const ownedWithoutThis =
      assumeAlreadyOwned && prop?.ownerId === ownerId ? Math.max(0, rawOwned - 1) : rawOwned;

    if (ownedWithoutThis === groupTiles.length - 1) {
      completesMonopoly = true;
      // Quy đổi sức mạnh thật của nhóm màu dựa trên khả năng xây nhà từ tiền mặt sau giao dịch
      const buildLevel = Math.min(
        3,
        Math.max(0, Math.floor(cashAfterTrade / Math.max(1, groupTiles.length * tile.housePrice))),
      );
      const rentScore = groupTiles.reduce(
        (sum, t) => sum + getTileLandingProbability(t.index) * (buildLevel === 0 ? t.rents[0] * 2 : t.rents[buildLevel]),
        0,
      );
      const groupBasePrice = groupTiles.reduce((sum, t) => sum + t.price, 0);
      const monopolyPremium = Math.min(groupBasePrice * 1.15, rentScore * 28);
      baseWorth += Math.max(tile.price * 0.45, monopolyPremium);
    } else if (ownedWithoutThis > 0) {
      baseWorth += tile.price * 0.16 * ownedWithoutThis;
    }
  } else if (tile.kind === 'station') {
    const rawOwned = countOwnedStations(state, ownerId);
    const ownedWithoutThis =
      assumeAlreadyOwned && prop?.ownerId === ownerId ? Math.max(0, rawOwned - 1) : rawOwned;
    baseWorth += tile.price * 0.22 * ownedWithoutThis;
  } else if (tile.kind === 'utility') {
    const rawOwned = countOwnedUtilities(state, ownerId);
    const ownedWithoutThis =
      assumeAlreadyOwned && prop?.ownerId === ownerId ? Math.max(0, rawOwned - 1) : rawOwned;
    if (ownedWithoutThis >= 1) baseWorth += tile.price * 0.25;
  }

  return { worth: Math.max(0, baseWorth - mortgageCost), completesMonopoly };
}

/**
 * Đánh giá lợi ích ròng tương đối cho mức Khó:
 * `myGain - partnerGain` (mình được gì trừ đi đối thủ được gì).
 * Chỉ sử dụng dữ liệu công khai (tiền mặt, ô đất, nhà, xác suất dừng ô).
 */
export function evaluateTradeRelativeAdvantage(
  state: GameState,
  viewerId: number,
  offer: TradeOffer,
): {
  myGain: number;
  partnerGain: number;
  relativeAdvantage: number;
  myInVal: number;
  myOutVal: number;
  iGainMonopoly: boolean;
  partnerGainsMonopoly: boolean;
} {
  const isRecipient = offer.toPlayerId === viewerId;
  const partnerId = isRecipient ? offer.fromPlayerId : offer.toPlayerId;
  const viewer = state.players.find((p) => p.id === viewerId);
  const partner = state.players.find((p) => p.id === partnerId);

  const myIncomingCash = isRecipient ? offer.offerCash : offer.requestCash;
  const myOutgoingCash = isRecipient ? offer.requestCash : offer.offerCash;
  const myIncomingTiles = isRecipient ? offer.offerTileIndices : offer.requestTileIndices;
  const myOutgoingTiles = isRecipient ? offer.requestTileIndices : offer.offerTileIndices;
  const myIncomingCards = isRecipient ? offer.offerJailCards : offer.requestJailCards;
  const myOutgoingCards = isRecipient ? offer.requestJailCards : offer.offerJailCards;

  const myCashAfter = (viewer?.cash ?? 0) + myIncomingCash - myOutgoingCash;
  const partnerCashAfter = (partner?.cash ?? 0) + myOutgoingCash - myIncomingCash;

  let myInVal = myIncomingCash + myIncomingCards * AI_TUNING.jailFreeCardValue;
  let myOutVal = myOutgoingCash + myOutgoingCards * AI_TUNING.jailFreeCardValue;
  let partnerInVal = myOutgoingCash + myOutgoingCards * AI_TUNING.jailFreeCardValue;
  let partnerOutVal = myIncomingCash + myIncomingCards * AI_TUNING.jailFreeCardValue;

  let iGainMonopoly = false;
  let partnerGainsMonopoly = false;

  for (const idx of myIncomingTiles) {
    const myRes = estimateStrategicTileWorth(state, viewerId, idx, myCashAfter, false);
    const partnerLoss = estimateStrategicTileWorth(state, partnerId, idx, partnerCashAfter, true);
    if (myRes.completesMonopoly) iGainMonopoly = true;
    myInVal += myRes.worth;
    partnerOutVal += partnerLoss.worth;
  }

  for (const idx of myOutgoingTiles) {
    const myLoss = estimateStrategicTileWorth(state, viewerId, idx, myCashAfter, true);
    const partnerRes = estimateStrategicTileWorth(state, partnerId, idx, partnerCashAfter, false);
    if (partnerRes.completesMonopoly) partnerGainsMonopoly = true;
    myOutVal += myLoss.worth;
    partnerInVal += partnerRes.worth;
  }

  const myGain = roundMoney(myInVal - myOutVal);
  const partnerGain = roundMoney(partnerInVal - partnerOutVal);
  return {
    myGain,
    partnerGain,
    relativeAdvantage: roundMoney(myGain - partnerGain),
    myInVal,
    myOutVal,
    iGainMonopoly,
    partnerGainsMonopoly,
  };
}

/**
 * Định giá một đề nghị đổi đất theo góc nhìn của `viewerId` (dương = có lợi, âm = bất lợi).
 */
export function evaluateTradeNetValue(
  state: GameState,
  viewerId: number,
  offer: TradeOffer,
  profile: AiPersonalityProfile,
  difficulty: AiDifficultyConfig,
): {
  netValue: number;
  totalGrossValue: number;
  incomingValue: number;
  outgoingValue: number;
  gainedMonopoly: boolean;
  lostMonopolyToOpponent: boolean;
} {
  const isRecipient = offer.toPlayerId === viewerId;
  const incomingCash = isRecipient ? offer.offerCash : offer.requestCash;
  const outgoingCash = isRecipient ? offer.requestCash : offer.offerCash;
  const incomingTiles = isRecipient ? offer.offerTileIndices : offer.requestTileIndices;
  const outgoingTiles = isRecipient ? offer.requestTileIndices : offer.offerTileIndices;
  const incomingCards = isRecipient ? offer.offerJailCards : offer.requestJailCards;
  const outgoingCards = isRecipient ? offer.requestJailCards : offer.offerJailCards;
  const partnerId = isRecipient ? offer.fromPlayerId : offer.toPlayerId;

  let incomingValue = incomingCash + incomingCards * AI_TUNING.jailFreeCardValue;
  let outgoingValue = outgoingCash + outgoingCards * AI_TUNING.jailFreeCardValue;
  let gainedMonopoly = false;
  let lostMonopolyToOpponent = false;

  for (const tileIdx of incomingTiles) {
    const val = evaluateTileValue(state, viewerId, tileIdx, profile, difficulty);
    if (val.completesOwnMonopoly) gainedMonopoly = true;
    // Nếu ô đang thế chấp thì trừ chi phí chuộc thêm 10%
    const mortgageDiscount = state.properties[tileIdx]?.mortgaged ? getMortgageValue(tileIdx) * 1.1 : 0;
    incomingValue += Math.max(0, val.estimatedValue - mortgageDiscount);
  }

  for (const tileIdx of outgoingTiles) {
    const val = evaluateTileValue(state, viewerId, tileIdx, profile, difficulty, {
      assumeOwned: true,
    });
    const mortgageDiscount = state.properties[tileIdx]?.mortgaged ? getMortgageValue(tileIdx) * 1.1 : 0;
    outgoingValue += Math.max(0, val.estimatedValue - mortgageDiscount);

    // Đánh giá nếu mất ô này giúp đối tác hoàn tất nhóm màu
    const tile = getTile(tileIdx);
    if (isPropertyTile(tile)) {
      const partnerOwned = countOwnedInGroup(state, partnerId, tile.group);
      const groupSize = getPropertyGroupTiles(tile.group).length;
      if (ownsFullGroup(state, viewerId, tile.group)) {
        outgoingValue += tile.price * 0.85;
      } else if (partnerOwned + 1 >= groupSize) {
        lostMonopolyToOpponent = true;
        outgoingValue +=
          tile.price *
          AI_TUNING.blockOpponentMonopolyBonus *
          0.55 *
          profile.opponentBlockWeight *
          Math.max(0.5, difficulty.blockAwareness);
      }
    }
  }

  const totalGrossValue = Math.max(
    AI_TUNING.minTradeBaseValue,
    (incomingValue + outgoingValue) / 2,
  );
  return {
    netValue: roundMoney(incomingValue - outgoingValue),
    totalGrossValue: roundMoney(totalGrossValue),
    incomingValue,
    outgoingValue,
    gainedMonopoly,
    lostMonopolyToOpponent,
  };
}
