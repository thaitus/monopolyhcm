import {
  BOARD_TILES,
  CAMPAIGN_CHAPTERS,
  CHARACTER_SKILLS,
  GAME_RULES,
  TACTIC_CARDS,
  TACTIC_RULES,
  type DeckType,
  type PropertyTileConfig,
} from '../data';
import {
  applyPassBid,
  applyPlaceBid,
  startAuction,
  validatePassBid,
  validatePlaceBid,
} from './auction';
import {
  advanceTurnAndResolveDeferredDebts,
  applyDeclareBankruptcy,
  applyPayDebt,
  chargeMultiple,
  chargePlayer,
  resolveActivePlayerDeferredDebtAfterAuction,
} from './bankruptcy';
import {
  canBuildOnTile,
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  countPlayerBuildings,
  findNearestTileIndex,
  getMortgageValue,
  getSellBuildingRefund,
  getStationTiles,
  getTile,
  getUnmortgageCost,
  getUtilityTiles,
  isPropertyTile,
  isPurchasableTile,
} from './board';
import {
  checkAndSetCampaignEnd,
  createCampaignState,
  getEffectivePassGoBonus,
} from './campaign';
import {
  createInitialDecks,
  drawCardFromDeck,
  returnJailFreeCardToDiscard,
} from './cards';
import {
  addLog,
  cloneState,
  getActivePlayer,
  getAlivePlayers,
  getDecisionPlayerId,
  getPlayerById,
} from './helpers';
import { calculateRent, type RentCalculationOptions } from './rent';
import { createRngState, rollDice } from './rng';
import {
  applyAcceptTrade,
  applyProposeTrade,
  applyRejectTrade,
  validateTradeOffer,
} from './trade';
import {
  getChuTuActiveSkillCash,
  getEffectiveBuildCost,
  getEffectivePurchasePrice,
  getEffectiveTaxAmount,
  getEffectiveUnmortgageCost,
  startSkillCooldown,
  validateUseActiveSkill,
} from './skills';
import {
  canDeferCurrentDebt,
  consumeTacticCard,
  createPendingCrateOffer,
  getHalfRentAmount,
  maybeEnterTacticChoicePhase,
  rollTacticCrate,
  validateChooseStepAdjust,
  validatePayDeferredDebt,
  validatePickTacticCard,
  validateRentDecision,
  validateUseTacticChooseDice,
  validateUseTacticFreeHouse,
  validateUseTacticFreeLand,
  validateUseTacticGoToStation,
  validateUseTacticInstantCash,
} from './tactics';
import type {
  ActionResult,
  CreateGameOptions,
  GameAction,
  GameState,
  PropertyState,
} from './types';

const MAX_LANDING_CHAIN_DEPTH = 6;

export function createGame(options: CreateGameOptions): GameState {
  if (
    options.players.length < GAME_RULES.minPlayers ||
    options.players.length > GAME_RULES.maxPlayers
  ) {
    throw new Error(
      `Số người chơi phải từ ${GAME_RULES.minPlayers} đến ${GAME_RULES.maxPlayers}.`,
    );
  }

  const baseRng = createRngState(options.seed);
  const deckInit = createInitialDecks(baseRng);

  const properties: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (isPurchasableTile(tile)) {
      properties[tile.index] = {
        ownerId: null,
        houses: 0,
        hasHotel: false,
        mortgaged: false,
      };
    }
  }

  const campaignCfg = options.campaignChapterId
    ? CAMPAIGN_CHAPTERS[options.campaignChapterId]
    : null;
  const skillsEnabled = options.skillsEnabled ?? campaignCfg?.rules.skillsEnabled ?? false;
  const eventsEnabled = options.eventsEnabled ?? campaignCfg?.rules.eventsEnabled ?? false;
  const tacticsEnabled = options.tacticsEnabled ?? campaignCfg?.rules.tacticsEnabled ?? false;
  const startingCash = campaignCfg?.rules.startingCash ?? GAME_RULES.startingCash;

  const state: GameState = {
    rng: deckInit.rng,
    round: 1,
    turn: 1,
    activePlayerIndex: 0,
    phase: 'pre_roll',
    hasRolled: false,
    extraRollEarned: false,
    lastDice: null,
    players: options.players.map((p, index) => ({
      id: index,
      name: p.name.trim() || `Người chơi ${index + 1}`,
      cash: startingCash,
      position: GAME_RULES.goTileIndex,
      inJail: false,
      jailTurns: 0,
      consecutiveDoubles: 0,
      jailFreeCards: [],
      bankrupt: false,
      bankruptTo: null,
      skillId: skillsEnabled ? (p.skillId ?? null) : null,
      skillCooldownReadyRound: 1,
      buyDiscountExpiresRound: null,
      activeBuyDiscount: null,
      bonusRollQueued: false,
      tacticCards: [],
      deferredDebt: null,
    })),
    properties,
    bank: {
      houses: GAME_RULES.bankHouses,
      hotels: GAME_RULES.bankHotels,
    },
    decks: deckInit.decks,
    pendingBuyTileIndex: null,
    pendingAuction: null,
    pendingBankAuctionQueue: [],
    pendingDebts: [],
    debtResumePhase: null,
    debtResumePlayerIndex: null,
    pendingForcedJailMove: null,
    pendingTrade: null,
    lastDrawnCardId: null,
    skillsEnabled,
    eventsEnabled,
    tacticsEnabled,
    activeCityEvent: null,
    upcomingCityEvent: null,
    lastCityEventId: null,
    pendingStepAdjust: null,
    pendingRentDecision: null,
    pendingTacticOffer: null,
    pendingLandingAfterTactic: null,
    campaign: campaignCfg
      ? createCampaignState(campaignCfg.id, options.campaignHumanPlayerId ?? 0)
      : null,
    winnerId: null,
    log: [],
  };

  if (tacticsEnabled && campaignCfg && (campaignCfg.rules.startingTacticCards ?? 0) > 0) {
    const count = Math.min(TACTIC_RULES.maxCards, campaignCfg.rules.startingTacticCards ?? 0);
    for (const player of state.players) {
      for (let i = 0; i < count; i += 1) {
        const rolled = rollTacticCrate(state.rng);
        state.rng = rolled.rng;
        player.tacticCards.push(rolled.cardId);
      }
    }
  }

  addLog(
    state,
    'system',
    campaignCfg
      ? `Bắt đầu ${campaignCfg.title} — ${campaignCfg.specialRuleName}: ${campaignCfg.specialRuleDescription}`
      : `Ván đấu Trùm Phố Sài Gòn bắt đầu với ${state.players.length} người chơi.`,
  );

  return state;
}

function sendPlayerToJail(state: GameState, playerId: number, reason: string): void {
  const player = getPlayerById(state, playerId)!;
  player.position = GAME_RULES.jailTileIndex;
  player.inJail = true;
  player.jailTurns = 0;
  player.consecutiveDoubles = 0;
  state.extraRollEarned = false;
  state.pendingBuyTileIndex = null;
  state.phase = 'post_roll';
  addLog(state, 'jail', `${player.name} vào Trạm kẹt xe (${reason}).`, {
    actorId: playerId,
    tileIndex: GAME_RULES.jailTileIndex,
  });
}

function awardPassGoBonus(state: GameState, playerId: number): void {
  const player = getPlayerById(state, playerId)!;
  const bonus = getEffectivePassGoBonus(state);
  player.cash += bonus;
  addLog(
    state,
    'move',
    `${player.name} qua Xuất phát, nhận ${bonus} triệu.`,
    { actorId: playerId, tileIndex: GAME_RULES.goTileIndex, amount: bonus },
  );
  if (state.skillsEnabled && player.skillId === 'player_main') {
    const cfg = CHARACTER_SKILLS.player_main;
    player.buyDiscountExpiresRound = state.round + cfg.voucherDurationRounds;
    addLog(
      state,
      'skill',
      `${player.name} kích hoạt ${cfg.passiveName}: nhận phiếu giảm 15% (tối đa ${cfg.buyDiscountMax} tr) mua đất trống, hết hạn cuối Vòng ${player.buyDiscountExpiresRound}.`,
      { actorId: playerId },
    );
  }
  if (state.tacticsEnabled && !player.bankrupt && !state.pendingTacticOffer) {
    const crate = createPendingCrateOffer(state.rng, playerId);
    state.rng = crate.rng;
    state.pendingTacticOffer = crate.offer;
    addLog(
      state,
      'tactic',
      `${player.name} qua Xuất phát: mở hòm thẻ mưu kế!`,
      { actorId: playerId, tileIndex: GAME_RULES.goTileIndex },
    );
  }
}

function movePlayerTo(
  state: GameState,
  playerId: number,
  targetIndex: number,
  awardPassGo: boolean,
): void {
  const player = getPlayerById(state, playerId)!;
  const fromIndex = player.position;
  const wrapped = targetIndex < fromIndex;
  player.position = targetIndex;

  if (awardPassGo && wrapped) {
    awardPassGoBonus(state, playerId);
  }
}

function movePlayerBySteps(
  state: GameState,
  playerId: number,
  delta: number,
): void {
  const player = getPlayerById(state, playerId)!;
  const rawNext = player.position + delta;
  const wrappedForward = delta > 0 && rawNext >= GAME_RULES.boardSize;
  const targetIndex = ((rawNext % GAME_RULES.boardSize) + GAME_RULES.boardSize) % GAME_RULES.boardSize;
  player.position = targetIndex;

  if (wrappedForward) {
    awardPassGoBonus(state, playerId);
  }
}

function maybePauseForTacticOrResolveLanding(
  state: GameState,
  playerId: number,
  diceTotal: number,
  options: RentCalculationOptions = {},
  depth = 0,
  rollUtilityDice = false,
): void {
  if (
    state.tacticsEnabled &&
    state.pendingTacticOffer &&
    state.pendingTacticOffer.playerId === playerId &&
    !getPlayerById(state, playerId)?.bankrupt &&
    !state.pendingLandingAfterTactic
  ) {
    state.pendingLandingAfterTactic = {
      playerId,
      diceTotal,
      stationMultiplier: options.stationMultiplier,
      utilityMultiplierOverride: options.utilityMultiplierOverride,
      rollUtilityDice,
      depth,
    };
    state.phase = 'tactic_choice';
    return;
  }

  let effectiveDiceTotal = diceTotal;
  if (rollUtilityDice) {
    const player = getPlayerById(state, playerId)!;
    const targetProp = state.properties[player.position];
    if (targetProp && targetProp.ownerId !== null && targetProp.ownerId !== playerId && !targetProp.mortgaged) {
      const specialRoll = rollDice(state.rng);
      state.rng = specialRoll.rng;
      effectiveDiceTotal = specialRoll.total;
      addLog(
        state,
        'dice',
        `${player.name} đổ xúc xắc tính tiền tiện ích: ${specialRoll.dice[0]} + ${specialRoll.dice[1]} = ${effectiveDiceTotal}.`,
        { actorId: playerId, tileIndex: player.position },
      );
    }
  }

  resolveLanding(state, playerId, effectiveDiceTotal, options, depth);
}

function resolveLanding(
  state: GameState,
  playerId: number,
  diceTotal: number,
  options: RentCalculationOptions = {},
  depth = 0,
): void {
  if (depth > MAX_LANDING_CHAIN_DEPTH) {
    state.phase = 'post_roll';
    return;
  }

  const player = getPlayerById(state, playerId)!;
  const tile = getTile(player.position);
  addLog(state, 'move', `${player.name} dừng tại ô ${tile.name}.`, {
    actorId: playerId,
    tileIndex: tile.index,
  });

  if (tile.kind === 'go' || tile.kind === 'jail' || tile.kind === 'parking') {
    state.phase = 'post_roll';
    return;
  }

  if (tile.kind === 'go_to_jail') {
    sendPlayerToJail(state, playerId, 'dừng ở ô Đi vào Trạm kẹt xe');
    return;
  }

  if (tile.kind === 'tax') {
    if (state.tacticsEnabled && player.tacticCards.includes('tax_free')) {
      consumeTacticCard(player, 'tax_free');
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ ${TACTIC_CARDS.tax_free.name}, miễn toàn bộ ${tile.name}!`,
        { actorId: playerId, tileIndex: tile.index, amount: 0 },
      );
      state.phase = 'post_roll';
      return;
    }
    const taxAmount = getEffectiveTaxAmount(state, playerId, tile.amount);
    const saved = tile.amount - taxAmount;
    addLog(
      state,
      'tax',
      `${player.name} phải nộp ${tile.name}: ${taxAmount} triệu${saved > 0 ? ` (đã giảm ${saved} tr nhờ ${CHARACTER_SKILLS.chu_tu.passiveName})` : ''}.`,
      {
        actorId: playerId,
        tileIndex: tile.index,
        amount: taxAmount,
      },
    );
    const paid = chargePlayer(state, playerId, taxAmount, null, tile.name, 'post_roll');
    if (paid) {
      state.phase = 'post_roll';
    }
    return;
  }

  if (tile.kind === 'chance' || tile.kind === 'fate') {
    const card = drawCardFromDeck(state, tile.kind);
    const effect = card.effect;

    switch (effect.type) {
      case 'move_to': {
        movePlayerTo(state, playerId, effect.tileIndex, effect.awardPassGo);
        maybePauseForTacticOrResolveLanding(state, playerId, diceTotal, {}, depth + 1);
        return;
      }
      case 'move_relative': {
        movePlayerBySteps(state, playerId, effect.delta);
        maybePauseForTacticOrResolveLanding(state, playerId, diceTotal, {}, depth + 1);
        return;
      }
      case 'nearest_station': {
        const nearest = findNearestTileIndex(
          player.position,
          getStationTiles().map((t) => t.index),
        );
        movePlayerTo(state, playerId, nearest, true);
        maybePauseForTacticOrResolveLanding(
          state,
          playerId,
          diceTotal,
          { stationMultiplier: effect.rentMultiplier },
          depth + 1,
        );
        return;
      }
      case 'nearest_utility': {
        const nearest = findNearestTileIndex(
          player.position,
          getUtilityTiles().map((t) => t.index),
        );
        movePlayerTo(state, playerId, nearest, true);
        maybePauseForTacticOrResolveLanding(
          state,
          playerId,
          diceTotal,
          { utilityMultiplierOverride: effect.rentMultiplier },
          depth + 1,
          true,
        );
        return;
      }
      case 'gain_cash': {
        player.cash += effect.amount;
        addLog(state, 'card', `${player.name} nhận ${effect.amount} triệu.`, {
          actorId: playerId,
          amount: effect.amount,
        });
        state.phase = 'post_roll';
        return;
      }
      case 'pay_cash': {
        const paid = chargePlayer(state, playerId, effect.amount, null, card.title, 'post_roll');
        if (paid) {
          state.phase = 'post_roll';
        }
        return;
      }
      case 'pay_each_player': {
        const others = getAlivePlayers(state).filter((p) => p.id !== playerId);
        const debts = others.map((other) => ({
          debtorId: playerId,
          creditorId: other.id,
          amount: effect.amount,
          reason: `${card.title} (trả ${other.name})`,
        }));
        const allPaid = chargeMultiple(state, debts, 'post_roll');
        if (allPaid) {
          state.phase = 'post_roll';
        }
        return;
      }
      case 'collect_from_each_player': {
        const others = getAlivePlayers(state).filter((p) => p.id !== playerId);
        const debts = others.map((other) => ({
          debtorId: other.id,
          creditorId: playerId,
          amount: effect.amount,
          reason: `${card.title} (trả ${player.name})`,
        }));
        const allPaid = chargeMultiple(state, debts, 'post_roll');
        if (allPaid) {
          state.phase = 'post_roll';
        }
        return;
      }
      case 'repairs': {
        const counts = countPlayerBuildings(state, playerId);
        const totalCost = counts.houses * effect.perHouse + counts.hotels * effect.perHotel;
        addLog(
          state,
          'card',
          `${player.name} sửa chữa (${counts.houses} nhà, ${counts.hotels} cao ốc): ${totalCost} triệu.`,
          { actorId: playerId, amount: totalCost },
        );
        const paid = chargePlayer(state, playerId, totalCost, null, card.title, 'post_roll');
        if (paid) {
          state.phase = 'post_roll';
        }
        return;
      }
      case 'go_to_jail': {
        sendPlayerToJail(state, playerId, card.title);
        return;
      }
      case 'jail_free_card': {
        player.jailFreeCards.push(tile.kind);
        addLog(state, 'card', `${player.name} giữ thẻ thoát kẹt xe "${card.title}".`, {
          actorId: playerId,
        });
        state.phase = 'post_roll';
        return;
      }
    }
  }

  // Ô mua được: property / station / utility
  if (isPurchasableTile(tile)) {
    const prop = state.properties[tile.index];
    if (prop.ownerId === null) {
      state.pendingBuyTileIndex = tile.index;
      state.phase = 'buy_decision';
      return;
    }

    if (prop.ownerId === playerId || prop.mortgaged) {
      state.phase = 'post_roll';
      return;
    }

    const owner = getPlayerById(state, prop.ownerId)!;
    const rent = calculateRent(state, tile.index, diceTotal, { ...options, payerId: playerId });
    if (rent <= 0) {
      state.phase = 'post_roll';
      return;
    }

    if (
      state.tacticsEnabled &&
      (player.tacticCards.includes('half_rent') || player.tacticCards.includes('free_rent'))
    ) {
      state.pendingRentDecision = {
        payerId: playerId,
        ownerId: owner.id,
        tileIndex: tile.index,
        fullRent: rent,
        halfRent: getHalfRentAmount(rent),
        reason: `Tiền thuê ${tile.name}`,
      };
      state.phase = 'rent_decision';
      const canFree = player.tacticCards.includes('free_rent');
      addLog(
        state,
        'tactic',
        `${player.name} dừng tại ${tile.name} (thuê ${rent} tr) — có thể dùng thẻ ${canFree ? TACTIC_CARDS.free_rent.name : TACTIC_CARDS.half_rent.name}.`,
        { actorId: playerId, tileIndex: tile.index, amount: rent },
      );
      return;
    }

    addLog(
      state,
      'rent',
      `${player.name} phải trả tiền thuê ${rent} triệu cho ${owner.name} tại ${tile.name}.`,
      { actorId: playerId, tileIndex: tile.index, amount: rent },
    );
    const paid = chargePlayer(
      state,
      playerId,
      rent,
      owner.id,
      `Tiền thuê ${tile.name}`,
      'post_roll',
    );
    if (paid) {
      state.phase = 'post_roll';
    }
  }
}

function handleRollDice(state: GameState, playerId: number): void {
  const player = getPlayerById(state, playerId)!;
  const rolled = rollDice(state.rng);
  state.rng = rolled.rng;
  state.lastDice = rolled.dice;
  state.hasRolled = true;

  const [d1, d2] = rolled.dice;
  addLog(
    state,
    'dice',
    `${player.name} đổ xúc xắc được ${d1} và ${d2} (tổng ${rolled.total})${rolled.isDouble ? ' — Đôi!' : ''}.`,
    { actorId: playerId },
  );

  // Trường hợp đang ở Trạm kẹt xe
  if (player.inJail) {
    if (rolled.isDouble) {
      // Quy tắc đã chốt: ra Trạm kẹt xe bằng đổ đôi thì được đi, nhưng KHÔNG đổ thêm.
      player.inJail = false;
      player.jailTurns = 0;
      player.consecutiveDoubles = 0;
      state.extraRollEarned = false;
      addLog(state, 'jail', `${player.name} đổ đôi nên thoát Trạm kẹt xe (không được đổ thêm).`, {
        actorId: playerId,
      });
      if (state.tacticsEnabled && player.tacticCards.includes('step_adjust')) {
        state.pendingStepAdjust = {
          playerId,
          dice: rolled.dice,
          baseSteps: rolled.total,
          wasJailRelease: true,
        };
        state.phase = 'step_adjust';
        return;
      }
      movePlayerBySteps(state, playerId, rolled.total);
      maybePauseForTacticOrResolveLanding(state, playerId, rolled.total);
      return;
    }

    player.jailTurns += 1;
    state.extraRollEarned = false;
    if (player.jailTurns >= GAME_RULES.maxJailTurns) {
      addLog(
        state,
        'jail',
        `${player.name} đã hết ${GAME_RULES.maxJailTurns} lượt kẹt xe, bắt buộc trả ${GAME_RULES.jailBail} triệu.`,
        { actorId: playerId, amount: GAME_RULES.jailBail },
      );
      if (player.cash >= GAME_RULES.jailBail) {
        player.cash -= GAME_RULES.jailBail;
        player.inJail = false;
        player.jailTurns = 0;
        movePlayerBySteps(state, playerId, rolled.total);
        maybePauseForTacticOrResolveLanding(state, playerId, rolled.total);
      } else {
        state.pendingForcedJailMove = { playerId, dice: rolled.dice };
        chargePlayer(
          state,
          playerId,
          GAME_RULES.jailBail,
          null,
          'Phí bắt buộc ra Trạm kẹt xe',
          'post_roll',
        );
      }
      return;
    }

    addLog(
      state,
      'jail',
      `${player.name} không đổ được đôi, tiếp tục ở Trạm kẹt xe (lượt ${player.jailTurns}/${GAME_RULES.maxJailTurns}).`,
      { actorId: playerId },
    );
    state.phase = 'post_roll';
    return;
  }

  // Trường hợp bình thường ngoài Trạm kẹt xe
  const hadBonusRoll = player.bonusRollQueued;
  player.bonusRollQueued = false;
  if (rolled.isDouble) {
    player.consecutiveDoubles += 1;
    if (player.consecutiveDoubles >= GAME_RULES.consecutiveDoublesToJail) {
      sendPlayerToJail(state, playerId, 'đổ đôi 3 lần liên tiếp');
      return;
    }
    state.extraRollEarned = true;
  } else {
    player.consecutiveDoubles = 0;
    state.extraRollEarned = hadBonusRoll;
  }

  if (state.tacticsEnabled && player.tacticCards.includes('step_adjust')) {
    state.pendingStepAdjust = {
      playerId,
      dice: rolled.dice,
      baseSteps: rolled.total,
      wasJailRelease: false,
    };
    state.phase = 'step_adjust';
    return;
  }

  movePlayerBySteps(state, playerId, rolled.total);
  maybePauseForTacticOrResolveLanding(state, playerId, rolled.total);
}

export function validateAction(
  state: GameState,
  playerId: number,
  action: GameAction,
): { ok: true } | { ok: false; error: string } {
  if (state.phase === 'game_over') {
    return { ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  const decisionPlayerId = getDecisionPlayerId(state);
  if (decisionPlayerId !== playerId) {
    return { ok: false, error: 'Hiện chưa đến lượt của bạn.' };
  }

  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ hoặc đã phá sản.' };
  }

  switch (action.type) {
    case 'roll_dice': {
      if (state.phase === 'pre_roll') return { ok: true };
      if (state.phase === 'post_roll' && state.extraRollEarned) return { ok: true };
      return { ok: false, error: 'Không thể đổ xúc xắc lúc này.' };
    }
    case 'choose_step_adjust':
      return validateChooseStepAdjust(state, playerId, action.delta);
    case 'pay_rent_full':
      return validateRentDecision(state, playerId, 'full');
    case 'use_tactic_half_rent':
      return validateRentDecision(state, playerId, 'half');
    case 'use_tactic_free_rent':
      return validateRentDecision(state, playerId, 'free');
    case 'use_tactic_defer_debt': {
      if (!canDeferCurrentDebt(state, playerId)) {
        return { ok: false, error: 'Hiện không thể dùng thẻ Hoãn nợ cho khoản nợ này.' };
      }
      return { ok: true };
    }
    case 'use_tactic_instant_cash':
      return validateUseTacticInstantCash(state, playerId);
    case 'use_tactic_go_to_station':
      return validateUseTacticGoToStation(state, playerId, action.tileIndex);
    case 'use_tactic_choose_dice':
      return validateUseTacticChooseDice(state, playerId, action.total);
    case 'use_tactic_free_house':
      return validateUseTacticFreeHouse(state, playerId, action.tileIndex);
    case 'use_tactic_free_land':
      return validateUseTacticFreeLand(state, playerId, action.tileIndex);
    case 'pay_deferred_debt':
      return validatePayDeferredDebt(state, playerId);
    case 'pick_tactic_card':
      return validatePickTacticCard(state, playerId, action.cardId, action.replaceIndex);
    case 'pay_jail_bail': {
      if (state.phase !== 'pre_roll' || !player.inJail) {
        return { ok: false, error: 'Chỉ trả phí thoát kẹt xe trước khi đổ xúc xắc khi đang bị kẹt.' };
      }
      if (player.cash < GAME_RULES.jailBail) {
        return { ok: false, error: `Cần ${GAME_RULES.jailBail} triệu để thoát Trạm kẹt xe.` };
      }
      return { ok: true };
    }
    case 'use_jail_card': {
      if (state.phase !== 'pre_roll' || !player.inJail) {
        return { ok: false, error: 'Chỉ dùng thẻ thoát kẹt xe trước khi đổ xúc xắc khi đang bị kẹt.' };
      }
      if (player.jailFreeCards.length === 0) {
        return { ok: false, error: 'Bạn không có thẻ thoát kẹt xe.' };
      }
      if (action.deck && !player.jailFreeCards.includes(action.deck)) {
        return { ok: false, error: 'Bạn không có thẻ thoát kẹt xe thuộc bộ bài này.' };
      }
      return { ok: true };
    }
    case 'buy_property': {
      if (state.phase !== 'buy_decision' || state.pendingBuyTileIndex === null) {
        return { ok: false, error: 'Hiện không có ô đất nào chờ mua.' };
      }
      if (state.tacticsEnabled && player.deferredDebt !== null) {
        return {
          ok: false,
          error: `Đang có khoản nợ hoãn ${player.deferredDebt.amount} tr (hạn Vòng ${player.deferredDebt.dueRound}), không được mua đất.`,
        };
      }
      const tile = getTile(state.pendingBuyTileIndex);
      if (!isPurchasableTile(tile)) {
        return { ok: false, error: 'Ô này không thể mua.' };
      }
      const priceInfo = getEffectivePurchasePrice(state, playerId, state.pendingBuyTileIndex);
      if (player.cash < priceInfo.finalPrice) {
        return { ok: false, error: `Cần ${priceInfo.finalPrice} triệu để mua ${tile.name}.` };
      }
      return { ok: true };
    }
    case 'decline_property': {
      if (state.phase !== 'buy_decision' || state.pendingBuyTileIndex === null) {
        return { ok: false, error: 'Hiện không có ô đất nào để từ chối mua.' };
      }
      return { ok: true };
    }
    case 'place_bid':
      return validatePlaceBid(state, playerId, action.amount);
    case 'pass_bid':
      return validatePassBid(state, playerId);
    case 'build_house': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll') {
        return { ok: false, error: 'Chỉ được xây nhà trong lượt của mình (không đang nợ/đấu giá).' };
      }
      return canBuildOnTile(state, playerId, action.tileIndex);
    }
    case 'sell_building': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll' && state.phase !== 'debt') {
        return { ok: false, error: 'Không thể bán nhà ở trạng thái hiện tại.' };
      }
      return canSellBuildingOnTile(state, playerId, action.tileIndex);
    }
    case 'mortgage_property': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll' && state.phase !== 'debt') {
        return { ok: false, error: 'Không thể thế chấp ở trạng thái hiện tại.' };
      }
      return canMortgageTile(state, playerId, action.tileIndex);
    }
    case 'unmortgage_property': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll') {
        return { ok: false, error: 'Chỉ được chuộc đất ngoài pha nợ/đấu giá.' };
      }
      return canUnmortgageTile(state, playerId, action.tileIndex);
    }
    case 'propose_trade': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll' && state.phase !== 'debt') {
        return { ok: false, error: 'Không thể đề nghị đổi đất ở trạng thái hiện tại.' };
      }
      return validateTradeOffer(state, playerId, action.offer);
    }
    case 'accept_trade': {
      if (state.phase !== 'trade_response' || !state.pendingTrade) {
        return { ok: false, error: 'Hiện không có đề nghị giao dịch nào.' };
      }
      if (state.pendingTrade.offer.toPlayerId !== playerId) {
        return { ok: false, error: 'Bạn không phải người nhận giao dịch.' };
      }
      return { ok: true };
    }
    case 'reject_trade': {
      if (state.phase !== 'trade_response' || !state.pendingTrade) {
        return { ok: false, error: 'Hiện không có đề nghị giao dịch nào.' };
      }
      if (state.pendingTrade.offer.toPlayerId !== playerId) {
        return { ok: false, error: 'Bạn không phải người nhận giao dịch.' };
      }
      return { ok: true };
    }
    case 'pay_debt': {
      if (state.phase !== 'debt' || state.pendingDebts.length === 0) {
        return { ok: false, error: 'Hiện không có khoản nợ nào.' };
      }
      const debt = state.pendingDebts[0];
      if (debt.debtorId !== playerId) {
        return { ok: false, error: 'Không phải lượt trả nợ của bạn.' };
      }
      if (player.cash < debt.amount) {
        return { ok: false, error: `Cần ${debt.amount} triệu để trả nợ.` };
      }
      return { ok: true };
    }
    case 'declare_bankruptcy': {
      if (state.phase !== 'debt' || state.pendingDebts.length === 0) {
        return { ok: false, error: 'Chỉ có thể tuyên bố phá sản khi đang mắc nợ.' };
      }
      return { ok: true };
    }
    case 'use_active_skill':
      return validateUseActiveSkill(state, playerId);
    case 'end_turn': {
      if (state.phase !== 'post_roll') {
        return { ok: false, error: 'Chưa thể kết thúc lượt lúc này.' };
      }
      if (state.extraRollEarned) {
        return { ok: false, error: 'Bạn đổ đôi nên cần đổ xúc xắc đi tiếp trước khi kết thúc lượt.' };
      }
      return { ok: true };
    }
  }
}

export function applyAction(
  currentState: GameState,
  playerId: number,
  action: GameAction,
): ActionResult {
  const validation = validateAction(currentState, playerId, action);
  if (!validation.ok) {
    return {
      ok: false,
      error: validation.error,
      state: currentState,
    };
  }

  const state = cloneState(currentState);
  const player = getPlayerById(state, playerId)!;

  switch (action.type) {
    case 'roll_dice': {
      handleRollDice(state, playerId);
      break;
    }
    case 'choose_step_adjust': {
      const pending = state.pendingStepAdjust!;
      state.pendingStepAdjust = null;
      const steps = Math.max(1, pending.baseSteps + action.delta);
      if (action.delta !== 0) {
        consumeTacticCard(player, 'step_adjust');
        const dir = action.delta > 0 ? '+1' : '-1';
        addLog(
          state,
          'tactic',
          `${player.name} dùng thẻ ${TACTIC_CARDS.step_adjust.name} (${dir} bước): đi ${steps} bước thay vì ${pending.baseSteps} bước.`,
          { actorId: playerId },
        );
      }
      movePlayerBySteps(state, playerId, steps);
      maybePauseForTacticOrResolveLanding(state, playerId, pending.baseSteps);
      break;
    }
    case 'pay_rent_full':
    case 'use_tactic_half_rent':
    case 'use_tactic_free_rent': {
      const pending = state.pendingRentDecision!;
      state.pendingRentDecision = null;
      const owner = getPlayerById(state, pending.ownerId);
      const useFree = action.type === 'use_tactic_free_rent';
      const useHalf = action.type === 'use_tactic_half_rent';
      const rentToPay = useFree ? 0 : useHalf ? pending.halfRent : pending.fullRent;
      if (useFree) {
        consumeTacticCard(player, 'free_rent');
        addLog(
          state,
          'tactic',
          `${player.name} dùng thẻ ${TACTIC_CARDS.free_rent.name}: miễn toàn bộ ${pending.fullRent} tr tiền thuê tại ${getTile(pending.tileIndex).name}!`,
          { actorId: playerId, tileIndex: pending.tileIndex, amount: 0 },
        );
        state.phase = 'post_roll';
        break;
      }
      if (useHalf) {
        consumeTacticCard(player, 'half_rent');
        addLog(
          state,
          'tactic',
          `${player.name} dùng thẻ ${TACTIC_CARDS.half_rent.name}: giảm tiền thuê từ ${pending.fullRent} tr còn ${rentToPay} tr.`,
          { actorId: playerId, tileIndex: pending.tileIndex, amount: rentToPay },
        );
      }
      addLog(
        state,
        'rent',
        `${player.name} phải trả tiền thuê ${rentToPay} triệu cho ${owner?.name ?? 'đối thủ'} tại ${getTile(pending.tileIndex).name}.`,
        { actorId: playerId, tileIndex: pending.tileIndex, amount: rentToPay },
      );
      const paid = chargePlayer(
        state,
        playerId,
        rentToPay,
        pending.ownerId,
        pending.reason,
        'post_roll',
      );
      if (paid) {
        state.phase = 'post_roll';
      }
      break;
    }
    case 'use_tactic_instant_cash': {
      consumeTacticCard(player, 'instant_cash_100');
      const bonus = TACTIC_RULES.instantCashAmount;
      player.cash += bonus;
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ ${TACTIC_CARDS.instant_cash_100.name}, nhận ngay +${bonus} triệu!`,
        { actorId: playerId, amount: bonus },
      );
      break;
    }
    case 'use_tactic_go_to_station': {
      consumeTacticCard(player, 'go_to_station');
      const targetIdx = action.tileIndex;
      const targetTile = getTile(targetIdx);
      const wrapped = targetIdx < player.position;
      const dist = (targetIdx - player.position + GAME_RULES.boardSize) % GAME_RULES.boardSize;
      player.position = targetIdx;
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ ${TACTIC_CARDS.go_to_station.name}, di chuyển thẳng tới ${targetTile.name}!`,
        { actorId: playerId, tileIndex: targetIdx },
      );
      if (wrapped) {
        awardPassGoBonus(state, playerId);
      }
      maybePauseForTacticOrResolveLanding(state, playerId, dist);
      break;
    }
    case 'use_tactic_choose_dice': {
      consumeTacticCard(player, 'choose_dice');
      const total = action.total;
      let d1 = Math.floor(total / 2);
      let d2 = total - d1;
      if (d1 === d2 && total > 2 && total < 12) {
        d1 -= 1;
        d2 += 1;
      }
      state.lastDice = [d1, d2];
      state.hasRolled = true;
      state.extraRollEarned = false;
      player.consecutiveDoubles = 0;
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ ${TACTIC_CARDS.choose_dice.name}, chọn đi đúng ${total} bước!`,
        { actorId: playerId },
      );
      movePlayerBySteps(state, playerId, total);
      maybePauseForTacticOrResolveLanding(state, playerId, total);
      break;
    }
    case 'use_tactic_free_house': {
      consumeTacticCard(player, 'free_house');
      const tile = getTile(action.tileIndex);
      const prop = state.properties[action.tileIndex];
      if (prop.houses < GAME_RULES.maxHousesPerProperty) {
        prop.houses += 1;
        state.bank.houses -= 1;
        addLog(
          state,
          'tactic',
          `${player.name} dùng thẻ ${TACTIC_CARDS.free_house.name}: xây miễn phí nhà thứ ${prop.houses} trên ${tile.name}!`,
          { actorId: playerId, tileIndex: action.tileIndex, amount: 0 },
        );
      } else {
        prop.houses = 0;
        prop.hasHotel = true;
        state.bank.houses += GAME_RULES.maxHousesPerProperty;
        state.bank.hotels -= 1;
        addLog(
          state,
          'tactic',
          `${player.name} dùng thẻ ${TACTIC_CARDS.free_house.name}: nâng cấp miễn phí lên Cao ốc trên ${tile.name}!`,
          { actorId: playerId, tileIndex: action.tileIndex, amount: 0 },
        );
      }
      break;
    }
    case 'use_tactic_free_land': {
      consumeTacticCard(player, 'free_land');
      const tile = getTile(action.tileIndex);
      const prop = state.properties[action.tileIndex];
      prop.ownerId = playerId;
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ Vàng ${TACTIC_CARDS.free_land.name}: sở hữu ngay ${tile.name} không mất tiền!`,
        { actorId: playerId, tileIndex: action.tileIndex, amount: 0 },
      );
      break;
    }
    case 'use_tactic_defer_debt': {
      const debt = state.pendingDebts.shift()!;
      consumeTacticCard(player, 'defer_debt');
      const dueRound = state.round + TACTIC_RULES.deferDebtRounds;
      player.deferredDebt = {
        amount: debt.amount,
        creditorId: debt.creditorId,
        reason: debt.reason,
        dueRound,
      };
      addLog(
        state,
        'tactic',
        `${player.name} dùng thẻ ${TACTIC_CARDS.defer_debt.name}: hoãn ${debt.amount} tr (${debt.reason}) đến Vòng ${dueRound}. Tạm khóa mua đất & xây nhà.`,
        { actorId: playerId, amount: debt.amount },
      );
      if (state.pendingDebts.length === 0) {
        const resumePhase = state.debtResumePhase ?? 'post_roll';
        const resumeIndex = state.debtResumePlayerIndex ?? state.activePlayerIndex;
        state.debtResumePhase = null;
        state.debtResumePlayerIndex = null;
        state.activePlayerIndex = resumeIndex;
        state.phase = resumePhase;
      }
      break;
    }
    case 'pay_deferred_debt': {
      const dd = player.deferredDebt!;
      player.deferredDebt = null;
      player.cash -= dd.amount;
      const creditor =
        dd.creditorId !== null
          ? state.players.find((p) => p.id === dd.creditorId && !p.bankrupt) ?? null
          : null;
      if (creditor) {
        creditor.cash += dd.amount;
      }
      addLog(
        state,
        'tactic',
        `${player.name} đã trả sớm khoản nợ hoãn ${dd.amount} tr (${dd.reason})${creditor ? ` cho ${creditor.name}` : ' cho ngân hàng'}.`,
        { actorId: playerId, amount: dd.amount },
      );
      break;
    }
    case 'pick_tactic_card': {
      state.pendingTacticOffer = null;
      if (action.cardId === null) {
        addLog(state, 'tactic', `${player.name} bỏ qua thẻ mưu kế mới.`, { actorId: playerId });
      } else if (player.tacticCards.length < TACTIC_RULES.maxCards) {
        player.tacticCards.push(action.cardId);
        addLog(
          state,
          'tactic',
          `${player.name} nhận thẻ mưu kế ${TACTIC_CARDS[action.cardId].icon} ${TACTIC_CARDS[action.cardId].name}.`,
          { actorId: playerId },
        );
      } else {
        const idx = action.replaceIndex!;
        const oldCard = player.tacticCards[idx];
        player.tacticCards[idx] = action.cardId;
        addLog(
          state,
          'tactic',
          `${player.name} đổi thẻ ${TACTIC_CARDS[oldCard].name} lấy ${TACTIC_CARDS[action.cardId].name}.`,
          { actorId: playerId },
        );
      }
      if (state.pendingLandingAfterTactic) {
        const resume = state.pendingLandingAfterTactic;
        state.pendingLandingAfterTactic = null;
        const resumeOptions: RentCalculationOptions = {
          stationMultiplier: resume.stationMultiplier,
          utilityMultiplierOverride: resume.utilityMultiplierOverride,
        };
        maybePauseForTacticOrResolveLanding(
          state,
          resume.playerId,
          resume.diceTotal,
          resumeOptions,
          resume.depth,
          resume.rollUtilityDice,
        );
      } else {
        state.phase = 'post_roll';
      }
      break;
    }
    case 'pay_jail_bail': {
      player.cash -= GAME_RULES.jailBail;
      player.inJail = false;
      player.jailTurns = 0;
      addLog(state, 'jail', `${player.name} trả ${GAME_RULES.jailBail} triệu để thoát Trạm kẹt xe.`, {
        actorId: playerId,
        amount: GAME_RULES.jailBail,
      });
      break;
    }
    case 'use_jail_card': {
      const targetDeck: DeckType = action.deck ?? player.jailFreeCards[0];
      const idx = player.jailFreeCards.indexOf(targetDeck);
      player.jailFreeCards.splice(idx, 1);
      returnJailFreeCardToDiscard(state, targetDeck);
      player.inJail = false;
      player.jailTurns = 0;
      addLog(state, 'jail', `${player.name} dùng thẻ thoát kẹt xe để rời Trạm kẹt xe.`, {
        actorId: playerId,
      });
      break;
    }
    case 'buy_property': {
      const tileIndex = state.pendingBuyTileIndex!;
      const tile = getTile(tileIndex);
      if (isPurchasableTile(tile)) {
        const priceInfo = getEffectivePurchasePrice(state, playerId, tileIndex);
        player.cash -= priceInfo.finalPrice;
        state.properties[tileIndex].ownerId = playerId;
        state.pendingBuyTileIndex = null;
        if (priceInfo.source === 'active_skill') {
          player.activeBuyDiscount = null;
        } else if (priceInfo.source === 'voucher') {
          player.buyDiscountExpiresRound = null;
        }
        state.phase = 'post_roll';
        const discountNote =
          priceInfo.discount > 0
            ? ` (giá gốc ${priceInfo.basePrice} tr, giảm ${priceInfo.discount} tr)`
            : '';
        addLog(
          state,
          'buy',
          `${player.name} mua ${tile.name} với giá ${priceInfo.finalPrice} triệu${discountNote}.`,
          {
            actorId: playerId,
            tileIndex,
            amount: priceInfo.finalPrice,
          },
        );
      }
      break;
    }
    case 'decline_property': {
      const tileIndex = state.pendingBuyTileIndex!;
      const tile = getTile(tileIndex);
      player.activeBuyDiscount = null;
      addLog(state, 'auction', `${player.name} không mua ${tile.name}, chuyển sang đấu giá.`, {
        actorId: playerId,
        tileIndex,
      });
      startAuction(state, tileIndex, {
        isBankruptcyAuction: false,
        resumePhase: 'post_roll',
      });
      break;
    }
    case 'place_bid': {
      const wasBankruptcyAuction = Boolean(state.pendingAuction?.isBankruptcyAuction);
      applyPlaceBid(state, playerId, action.amount);
      if (wasBankruptcyAuction && state.phase === 'pre_roll') {
        resolveActivePlayerDeferredDebtAfterAuction(state);
      }
      break;
    }
    case 'pass_bid': {
      const wasBankruptcyAuction = Boolean(state.pendingAuction?.isBankruptcyAuction);
      applyPassBid(state, playerId);
      if (wasBankruptcyAuction && state.phase === 'pre_roll') {
        resolveActivePlayerDeferredDebtAfterAuction(state);
      }
      break;
    }
    case 'build_house': {
      const tile = getTile(action.tileIndex) as PropertyTileConfig;
      const prop = state.properties[action.tileIndex];
      const buildCost = getEffectiveBuildCost(state, playerId, action.tileIndex);
      player.cash -= buildCost;
      const savedNote = buildCost < tile.housePrice ? ` (giảm ${tile.housePrice - buildCost} tr nhờ ${CHARACTER_SKILLS.anh_bay.passiveName})` : '';
      if (prop.houses < GAME_RULES.maxHousesPerProperty) {
        prop.houses += 1;
        state.bank.houses -= 1;
        addLog(
          state,
          'build',
          `${player.name} xây nhà thứ ${prop.houses} tại ${tile.name} (-${buildCost} triệu)${savedNote}.`,
          { actorId: playerId, tileIndex: tile.index, amount: buildCost },
        );
      } else {
        prop.houses = 0;
        prop.hasHotel = true;
        state.bank.houses += GAME_RULES.maxHousesPerProperty;
        state.bank.hotels -= 1;
        addLog(
          state,
          'build',
          `${player.name} nâng cấp cao ốc tại ${tile.name} (-${buildCost} triệu)${savedNote}.`,
          { actorId: playerId, tileIndex: tile.index, amount: buildCost },
        );
      }
      break;
    }
    case 'sell_building': {
      const tile = getTile(action.tileIndex);
      if (isPropertyTile(tile)) {
        const prop = state.properties[action.tileIndex];
        const refund = getSellBuildingRefund(tile.index);
        if (prop.hasHotel) {
          prop.hasHotel = false;
          prop.houses = GAME_RULES.maxHousesPerProperty;
          state.bank.hotels += 1;
          state.bank.houses -= GAME_RULES.maxHousesPerProperty;
          addLog(state, 'sell', `${player.name} bán cao ốc tại ${tile.name} (+${refund} triệu).`, {
            actorId: playerId,
            tileIndex: tile.index,
            amount: refund,
          });
        } else {
          prop.houses -= 1;
          state.bank.houses += 1;
          addLog(state, 'sell', `${player.name} bán 1 nhà tại ${tile.name} (+${refund} triệu).`, {
            actorId: playerId,
            tileIndex: tile.index,
            amount: refund,
          });
        }
        player.cash += refund;
      }
      break;
    }
    case 'mortgage_property': {
      const tile = getTile(action.tileIndex);
      const prop = state.properties[action.tileIndex];
      const value = getMortgageValue(tile.index);
      prop.mortgaged = true;
      player.cash += value;
      addLog(state, 'mortgage', `${player.name} thế chấp ${tile.name} nhận ${value} triệu.`, {
        actorId: playerId,
        tileIndex: tile.index,
        amount: value,
      });
      break;
    }
    case 'unmortgage_property': {
      const tile = getTile(action.tileIndex);
      const prop = state.properties[action.tileIndex];
      const baseCost = getUnmortgageCost(tile.index);
      const cost = getEffectiveUnmortgageCost(state, playerId, tile.index);
      player.cash -= cost;
      prop.mortgaged = false;
      const waivedNote =
        cost < baseCost ? ` (miễn lãi ${baseCost - cost} tr nhờ ${CHARACTER_SKILLS.chu_tu.passiveName})` : '';
      addLog(state, 'mortgage', `${player.name} chuộc lại ${tile.name} hết ${cost} triệu${waivedNote}.`, {
        actorId: playerId,
        tileIndex: tile.index,
        amount: cost,
      });
      break;
    }
    case 'propose_trade': {
      applyProposeTrade(state, action.offer);
      break;
    }
    case 'accept_trade': {
      const res = applyAcceptTrade(state, playerId);
      if (!res.ok) {
        return { ok: false, error: res.error, state: currentState };
      }
      break;
    }
    case 'reject_trade': {
      const res = applyRejectTrade(state, playerId);
      if (!res.ok) {
        return { ok: false, error: res.error, state: currentState };
      }
      break;
    }
    case 'pay_debt': {
      const res = applyPayDebt(state, playerId);
      if (!res.ok) {
        return { ok: false, error: res.error, state: currentState };
      }
      if (
        res.allDebtsCleared &&
        state.pendingForcedJailMove &&
        state.pendingForcedJailMove.playerId === playerId
      ) {
        const move = state.pendingForcedJailMove;
        state.pendingForcedJailMove = null;
        player.inJail = false;
        player.jailTurns = 0;
        const total = move.dice[0] + move.dice[1];
        movePlayerBySteps(state, playerId, total);
        maybePauseForTacticOrResolveLanding(state, playerId, total);
      }
      break;
    }
    case 'declare_bankruptcy': {
      const res = applyDeclareBankruptcy(state, playerId);
      if (!res.ok) {
        return { ok: false, error: res.error, state: currentState };
      }
      break;
    }
    case 'use_active_skill': {
      startSkillCooldown(state, player);
      if (player.skillId === 'player_main') {
        const nearestStation = findNearestTileIndex(
          player.position,
          getStationTiles().map((t) => t.index),
        );
        state.extraRollEarned = false;
        state.hasRolled = true;
        addLog(
          state,
          'skill',
          `${player.name} dùng ${CHARACTER_SKILLS.player_main.activeName}, đi thẳng đến ${getTile(nearestStation).name}.`,
          { actorId: playerId, tileIndex: nearestStation },
        );
        movePlayerTo(state, playerId, nearestStation, true);
        maybePauseForTacticOrResolveLanding(state, playerId, 0);
      } else if (player.skillId === 'co_sau' && state.pendingBuyTileIndex !== null) {
        const cfg = CHARACTER_SKILLS.co_sau;
        player.activeBuyDiscount = {
          tileIndex: state.pendingBuyTileIndex,
          discountRate: cfg.buyDiscountRate,
          maxDiscount: cfg.buyDiscountMax,
          label: cfg.activeName,
        };
        addLog(
          state,
          'skill',
          `${player.name} dùng ${cfg.activeName}: giảm 25% (tối đa ${cfg.buyDiscountMax} tr) khi mua ${getTile(state.pendingBuyTileIndex).name}.`,
          { actorId: playerId, tileIndex: state.pendingBuyTileIndex },
        );
      } else if (player.skillId === 'chu_tu') {
        const bonusCash = getChuTuActiveSkillCash(state, playerId);
        player.cash += bonusCash;
        addLog(
          state,
          'skill',
          `${player.name} dùng ${CHARACTER_SKILLS.chu_tu.activeName}, nhận ${bonusCash} triệu.`,
          { actorId: playerId, amount: bonusCash },
        );
      } else if (player.skillId === 'anh_bay') {
        if (player.inJail) {
          player.inJail = false;
          player.jailTurns = 0;
          addLog(
            state,
            'skill',
            `${player.name} dùng ${CHARACTER_SKILLS.anh_bay.activeName}, thoát Trạm kẹt xe miễn phí.`,
            { actorId: playerId },
          );
        } else if (state.phase === 'post_roll') {
          state.extraRollEarned = true;
          addLog(
            state,
            'skill',
            `${player.name} dùng ${CHARACTER_SKILLS.anh_bay.activeName}, nhận thêm 1 lượt đổ xúc xắc!`,
            { actorId: playerId },
          );
        } else {
          player.bonusRollQueued = true;
          addLog(
            state,
            'skill',
            `${player.name} dùng ${CHARACTER_SKILLS.anh_bay.activeName}, sẽ được đổ thêm 1 lượt sau lần đổ này!`,
            { actorId: playerId },
          );
        }
      }
      break;
    }
    case 'end_turn': {
      advanceTurnAndResolveDeferredDebts(state);
      break;
    }
  }

  // Nếu người chơi đang giữ lượt đã qua Xuất phát và vừa về pha post_roll -> hỏi chọn thẻ mưu kế
  if (action.type !== 'pick_tactic_card') {
    maybeEnterTacticChoicePhase(state);
  }

  if (state.campaign && state.phase !== 'game_over') {
    checkAndSetCampaignEnd(state);
  }

  return { ok: true, state };
}

export function getAvailableActionTypes(state: GameState): GameAction['type'][] {
  const playerId = getDecisionPlayerId(state);
  if (playerId === null) return [];
  const player = getPlayerById(state, playerId);
  if (!player) return [];

  const actions: GameAction['type'][] = [];

  if (state.phase === 'step_adjust') {
    actions.push('choose_step_adjust');
    return actions;
  }

  if (state.phase === 'rent_decision') {
    actions.push('pay_rent_full');
    if (player.tacticCards.includes('half_rent')) actions.push('use_tactic_half_rent');
    if (player.tacticCards.includes('free_rent')) actions.push('use_tactic_free_rent');
    return actions;
  }

  if (state.phase === 'tactic_choice') {
    actions.push('pick_tactic_card');
    return actions;
  }

  if (state.phase === 'pre_roll') {
    actions.push('roll_dice');
    if (validatePayDeferredDebt(state, playerId).ok) actions.push('pay_deferred_debt');
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    if (player.inJail && player.cash >= GAME_RULES.jailBail) actions.push('pay_jail_bail');
    if (player.inJail && player.jailFreeCards.length > 0) actions.push('use_jail_card');
    actions.push('build_house', 'sell_building', 'mortgage_property', 'unmortgage_property', 'propose_trade');
    return actions;
  }

  if (state.phase === 'buy_decision') {
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    const tileIndex = state.pendingBuyTileIndex;
    if (tileIndex !== null && !(state.tacticsEnabled && player.deferredDebt !== null)) {
      const tile = getTile(tileIndex);
      const priceInfo = getEffectivePurchasePrice(state, playerId, tileIndex);
      if (isPurchasableTile(tile) && player.cash >= priceInfo.finalPrice) {
        actions.push('buy_property');
      }
    }
    actions.push('decline_property');
    return actions;
  }

  if (state.phase === 'auction') {
    actions.push('place_bid', 'pass_bid');
    return actions;
  }

  if (state.phase === 'trade_response') {
    actions.push('accept_trade', 'reject_trade');
    return actions;
  }

  if (state.phase === 'debt') {
    const debt = state.pendingDebts[0];
    if (debt && player.cash >= debt.amount) actions.push('pay_debt');
    if (canDeferCurrentDebt(state, playerId)) actions.push('use_tactic_defer_debt');
    actions.push('sell_building', 'mortgage_property', 'propose_trade', 'declare_bankruptcy');
    return actions;
  }

  if (state.phase === 'post_roll') {
    if (state.extraRollEarned) {
      actions.push('roll_dice');
    } else {
      actions.push('end_turn');
    }
    if (validatePayDeferredDebt(state, playerId).ok) actions.push('pay_deferred_debt');
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    actions.push('build_house', 'sell_building', 'mortgage_property', 'unmortgage_property', 'propose_trade');
    return actions;
  }

  return actions;
}

export { getActivePlayer, getDecisionPlayerId };
