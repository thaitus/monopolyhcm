import {
  BOARD_TILES,
  CHARACTER_SKILLS,
  GAME_RULES,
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
  applyDeclareBankruptcy,
  applyPayDebt,
  chargeMultiple,
  chargePlayer,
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
  createInitialDecks,
  drawCardFromDeck,
  returnJailFreeCardToDiscard,
} from './cards';
import {
  addLog,
  advanceTurnToNextAlivePlayer,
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
      cash: GAME_RULES.startingCash,
      position: GAME_RULES.goTileIndex,
      inJail: false,
      jailTurns: 0,
      consecutiveDoubles: 0,
      jailFreeCards: [],
      bankrupt: false,
      bankruptTo: null,
      skillId: options.skillsEnabled ? (p.skillId ?? null) : null,
      skillCooldownReadyRound: 1,
      buyDiscountExpiresRound: null,
      activeBuyDiscount: null,
      bonusRollQueued: false,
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
    skillsEnabled: Boolean(options.skillsEnabled),
    winnerId: null,
    log: [],
  };

  addLog(
    state,
    'system',
    `Ván đấu Trùm Phố Sài Gòn bắt đầu với ${state.players.length} người chơi.`,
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
  player.cash += GAME_RULES.passGoBonus;
  addLog(
    state,
    'move',
    `${player.name} qua Xuất phát, nhận ${GAME_RULES.passGoBonus} triệu.`,
    { actorId: playerId, tileIndex: GAME_RULES.goTileIndex, amount: GAME_RULES.passGoBonus },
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
        resolveLanding(state, playerId, diceTotal, {}, depth + 1);
        return;
      }
      case 'move_relative': {
        movePlayerBySteps(state, playerId, effect.delta);
        resolveLanding(state, playerId, diceTotal, {}, depth + 1);
        return;
      }
      case 'nearest_station': {
        const nearest = findNearestTileIndex(
          player.position,
          getStationTiles().map((t) => t.index),
        );
        movePlayerTo(state, playerId, nearest, true);
        resolveLanding(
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
        const targetProp = state.properties[nearest];
        let utilityDiceTotal = diceTotal;
        if (targetProp && targetProp.ownerId !== null && targetProp.ownerId !== playerId && !targetProp.mortgaged) {
          const specialRoll = rollDice(state.rng);
          state.rng = specialRoll.rng;
          utilityDiceTotal = specialRoll.total;
          addLog(
            state,
            'dice',
            `${player.name} đổ xúc xắc tính tiền tiện ích: ${specialRoll.dice[0]} + ${specialRoll.dice[1]} = ${utilityDiceTotal}.`,
            { actorId: playerId, tileIndex: nearest },
          );
        }
        resolveLanding(
          state,
          playerId,
          utilityDiceTotal,
          { utilityMultiplierOverride: effect.rentMultiplier },
          depth + 1,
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
      movePlayerBySteps(state, playerId, rolled.total);
      resolveLanding(state, playerId, rolled.total);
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
        resolveLanding(state, playerId, rolled.total);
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

  movePlayerBySteps(state, playerId, rolled.total);
  resolveLanding(state, playerId, rolled.total);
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
      applyPlaceBid(state, playerId, action.amount);
      break;
    }
    case 'pass_bid': {
      applyPassBid(state, playerId);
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
        resolveLanding(state, playerId, total);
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
        resolveLanding(state, playerId, 0);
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
      advanceTurnToNextAlivePlayer(state);
      break;
    }
  }

  return { ok: true, state };
}

export function getAvailableActionTypes(state: GameState): GameAction['type'][] {
  const playerId = getDecisionPlayerId(state);
  if (playerId === null) return [];
  const player = getPlayerById(state, playerId);
  if (!player) return [];

  const actions: GameAction['type'][] = [];

  if (state.phase === 'pre_roll') {
    actions.push('roll_dice');
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    if (player.inJail && player.cash >= GAME_RULES.jailBail) actions.push('pay_jail_bail');
    if (player.inJail && player.jailFreeCards.length > 0) actions.push('use_jail_card');
    actions.push('build_house', 'sell_building', 'mortgage_property', 'unmortgage_property', 'propose_trade');
    return actions;
  }

  if (state.phase === 'buy_decision') {
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    const tileIndex = state.pendingBuyTileIndex;
    if (tileIndex !== null) {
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
    actions.push('sell_building', 'mortgage_property', 'propose_trade', 'declare_bankruptcy');
    return actions;
  }

  if (state.phase === 'post_roll') {
    if (state.extraRollEarned) {
      actions.push('roll_dice');
    } else {
      actions.push('end_turn');
    }
    if (validateUseActiveSkill(state, playerId).ok) actions.push('use_active_skill');
    actions.push('build_house', 'sell_building', 'mortgage_property', 'unmortgage_property', 'propose_trade');
    return actions;
  }

  return actions;
}

export { getActivePlayer, getDecisionPlayerId };
