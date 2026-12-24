import { describe, expect, it } from 'vitest';
import {
  BOARD_TILES,
  GAME_RULES,
} from '../src/data';
import {
  applyAction,
  canBuildOnTile,
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  createGame,
  createRngState,
  getDecisionPlayerId,
  getTile,
  isPropertyTile,
  isPurchasableTile,
  nextInt,
  validateAction,
  type GameAction,
  type GameState,
  type RngState,
} from '../src/core';

function assertInvariant(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function checkInvariants(state: GameState, context: string): void {
  // 1. Tổng nhà trên bàn + trong ngân hàng = 32; cao ốc = 12
  let boardHouses = 0;
  let boardHotels = 0;

  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    const prop = state.properties[tile.index];
    assertInvariant(prop !== undefined, `${context}: thiếu PropertyState ô ${tile.index}`);

    if (prop.ownerId !== null) {
      const owner = state.players.find((p) => p.id === prop.ownerId);
      assertInvariant(owner !== undefined, `${context}: chủ sở hữu ô ${tile.index} không tồn tại`);
      assertInvariant(!owner!.bankrupt, `${context}: người phá sản vẫn giữ ô ${tile.index}`);
    }

    assertInvariant(prop.houses >= 0 && prop.houses <= 4, `${context}: số nhà sai ở ô ${tile.index}`);
    if (prop.hasHotel) {
      assertInvariant(prop.houses === 0, `${context}: vừa có cao ốc vừa có nhà ở ô ${tile.index}`);
    }
    if (prop.mortgaged) {
      assertInvariant(prop.houses === 0, `${context}: ô thế chấp còn nhà ${tile.index}`);
      assertInvariant(!prop.hasHotel, `${context}: ô thế chấp còn cao ốc ${tile.index}`);
    }

    if (isPropertyTile(tile)) {
      if (prop.hasHotel) {
        boardHotels += 1;
      } else {
        boardHouses += prop.houses;
      }
    }
  }

  assertInvariant(state.bank.houses >= 0, `${context}: ngân hàng nhà âm`);
  assertInvariant(state.bank.hotels >= 0, `${context}: ngân hàng cao ốc âm`);
  assertInvariant(
    boardHouses + state.bank.houses === GAME_RULES.bankHouses,
    `${context}: bảo toàn 32 nhà (${boardHouses} + ${state.bank.houses})`,
  );
  assertInvariant(
    boardHotels + state.bank.hotels === GAME_RULES.bankHotels,
    `${context}: bảo toàn 12 cao ốc (${boardHotels} + ${state.bank.hotels})`,
  );

  // 2. Tiền không âm ở mọi trạng thái (vì nợ được xếp hàng riêng trong pendingDebts)
  for (const player of state.players) {
    assertInvariant(Number.isFinite(player.cash), `${context}: tiền không hữu hạn cho ${player.name}`);
    assertInvariant(Number.isInteger(player.cash), `${context}: tiền không nguyên (${player.cash}) cho ${player.name}`);
    assertInvariant(player.cash >= 0, `${context}: tiền âm (${player.cash}) cho ${player.name} ở pha ${state.phase}`);
    assertInvariant(
      player.position >= 0 && player.position < GAME_RULES.boardSize,
      `${context}: vị trí sai`,
    );
  }

  // 3. Không kẹt trạng thái: khi chưa kết thúc thì phải có người quyết định hợp lệ
  if (state.phase !== 'game_over') {
    const decisionId = getDecisionPlayerId(state);
    assertInvariant(decisionId !== null, `${context}: không có người quyết định ở pha ${state.phase}`);
    const actor = state.players.find((p) => p.id === decisionId);
    assertInvariant(
      Boolean(actor && !actor.bankrupt),
      `${context}: người quyết định đã phá sản ở pha ${state.phase}`,
    );
  } else {
    const alive = state.players.filter((p) => !p.bankrupt);
    assertInvariant(alive.length === 1, `${context}: game_over nhưng số người còn lại != 1`);
    assertInvariant(state.winnerId === alive[0].id, `${context}: winnerId không khớp`);
  }
}

function collectValidActions(state: GameState, playerId: number, pickRng: RngState): {
  actions: GameAction[];
  rng: RngState;
} {
  let rng = pickRng;
  const player = state.players.find((p) => p.id === playerId)!;
  const candidates: GameAction[] = [];

  if (state.phase === 'pre_roll') {
    candidates.push({ type: 'roll_dice' });
    if (player.inJail && player.cash >= GAME_RULES.jailBail) {
      candidates.push({ type: 'pay_jail_bail' });
    }
    if (player.inJail && player.jailFreeCards.length > 0) {
      candidates.push({ type: 'use_jail_card', deck: player.jailFreeCards[0] });
    }
  } else if (state.phase === 'buy_decision') {
    candidates.push({ type: 'buy_property' }, { type: 'decline_property' });
  } else if (state.phase === 'auction') {
    const auction = state.pendingAuction!;
    const minBid = auction.highestBid + GAME_RULES.auctionMinIncrement;
    candidates.push({ type: 'pass_bid' });
    if (player.cash >= minBid) {
      const tile = getTile(auction.tileIndex);
      const tilePrice = isPurchasableTile(tile) ? tile.price : 100;
      const maxReasonable = Math.min(player.cash, Math.max(minBid, tilePrice * 2));
      const bidStep = nextInt(rng, minBid, maxReasonable);
      rng = bidStep.rng;
      candidates.push({ type: 'place_bid', amount: minBid });
      candidates.push({ type: 'place_bid', amount: bidStep.value });
    }
  } else if (state.phase === 'trade_response') {
    candidates.push({ type: 'accept_trade' }, { type: 'reject_trade' });
  } else if (state.phase === 'debt') {
    candidates.push({ type: 'pay_debt' }, { type: 'declare_bankruptcy' });
  } else if (state.phase === 'post_roll') {
    if (state.extraRollEarned) {
      candidates.push({ type: 'roll_dice' });
    } else {
      candidates.push({ type: 'end_turn' });
    }
  }

  // Các hành động quản lý tài sản hợp lệ
  if (state.phase === 'pre_roll' || state.phase === 'post_roll' || state.phase === 'debt') {
    for (const tile of BOARD_TILES) {
      if (!isPurchasableTile(tile)) continue;
      if (state.properties[tile.index].ownerId !== playerId) continue;

      if (state.phase !== 'debt' && canBuildOnTile(state, playerId, tile.index).ok) {
        candidates.push({ type: 'build_house', tileIndex: tile.index });
      }
      if (canSellBuildingOnTile(state, playerId, tile.index).ok) {
        candidates.push({ type: 'sell_building', tileIndex: tile.index });
      }
      if (canMortgageTile(state, playerId, tile.index).ok) {
        candidates.push({ type: 'mortgage_property', tileIndex: tile.index });
      }
      if (state.phase !== 'debt' && canUnmortgageTile(state, playerId, tile.index).ok) {
        candidates.push({ type: 'unmortgage_property', tileIndex: tile.index });
      }
    }

    // Thỉnh thoảng thử đề nghị đổi đất để kiểm tra luồng trade_response
    const tradeChance = nextInt(rng, 1, 12);
    rng = tradeChance.rng;
    if (tradeChance.value === 1) {
      const others = state.players.filter((p) => !p.bankrupt && p.id !== playerId);
      if (others.length > 0) {
        const otherPick = nextInt(rng, 0, others.length - 1);
        rng = otherPick.rng;
        const target = others[otherPick.value];
        const myTiles = BOARD_TILES.filter(
          (t) => isPurchasableTile(t) && state.properties[t.index].ownerId === playerId,
        ).map((t) => t.index);
        const theirTiles = BOARD_TILES.filter(
          (t) => isPurchasableTile(t) && state.properties[t.index].ownerId === target.id,
        ).map((t) => t.index);

        if (myTiles.length > 0 && target.cash >= 50) {
          candidates.push({
            type: 'propose_trade',
            offer: {
              fromPlayerId: playerId,
              toPlayerId: target.id,
              offerCash: 0,
              offerTileIndices: [myTiles[0]],
              offerJailCards: 0,
              requestCash: 50,
              requestTileIndices: [],
              requestJailCards: 0,
            },
          });
        } else if (theirTiles.length > 0 && player.cash >= 50) {
          candidates.push({
            type: 'propose_trade',
            offer: {
              fromPlayerId: playerId,
              toPlayerId: target.id,
              offerCash: 50,
              offerTileIndices: [],
              offerJailCards: 0,
              requestCash: 0,
              requestTileIndices: [theirTiles[0]],
              requestJailCards: 0,
            },
          });
        }
      }
    }
  }

  const valid = candidates.filter((action) => validateAction(state, playerId, action).ok);
  return { actions: valid, rng };
}

describe('Kiểm thử tự chơi ngẫu nhiên 200 ván (fuzz / bất biến)', () => {
  it(
    'chơi 200 ván (seed cố định, tối đa 500 vòng) không kẹt trạng thái và giữ mọi bất biến sau từng bước',
    () => {
      let finishedGames = 0;
      let drawGames = 0;
      let totalSteps = 0;

      for (let gameIdx = 0; gameIdx < 200; gameIdx += 1) {
        const gameSeed = 10000 + gameIdx * 37;
        let state = createGame({
          seed: gameSeed,
          players: [
            { name: 'Người 1' },
            { name: 'Người 2' },
            { name: 'Người 3' },
            { name: 'Người 4' },
          ],
        });
        let pickerRng = createRngState(900000 + gameIdx * 97);

        let stepsInGame = 0;
        const maxSteps = 20000;

        while (state.phase !== 'game_over' && state.round <= 500 && stepsInGame < maxSteps) {
          const decisionId = getDecisionPlayerId(state)!;
          const { actions, rng } = collectValidActions(state, decisionId, pickerRng);
          pickerRng = rng;

          assertInvariant(
            actions.length > 0,
            `Ván #${gameIdx} (seed ${gameSeed}) bước ${stepsInGame} vòng ${state.round} pha ${state.phase} bị kẹt không có hành động hợp lệ`,
          );

          const choice = nextInt(pickerRng, 0, actions.length - 1);
          pickerRng = choice.rng;
          const action = actions[choice.value];

          const res = applyAction(state, decisionId, action);
          assertInvariant(
            res.ok,
            `Ván #${gameIdx} (seed ${gameSeed}) bước ${stepsInGame}: hành động hợp lệ ${JSON.stringify(action)} thất bại: ${res.ok ? '' : res.error}`,
          );

          state = res.state;
          stepsInGame += 1;
          totalSteps += 1;

          checkInvariants(
            state,
            `Ván #${gameIdx} (seed ${gameSeed}) bước ${stepsInGame} vòng ${state.round} pha ${state.phase} action ${action.type}`,
          );
        }

        expect(
          stepsInGame < maxSteps,
          `Ván #${gameIdx} (seed ${gameSeed}) vượt giới hạn ${maxSteps} bước ở vòng ${state.round} pha ${state.phase} (nghi lặp vô hạn!)`,
        ).toBe(true);

        if (state.phase === 'game_over') {
          finishedGames += 1;
        } else {
          drawGames += 1;
        }
      }

      expect(finishedGames + drawGames).toBe(200);
      expect(totalSteps).toBeGreaterThan(2000);
    },
    60000,
  );
});
