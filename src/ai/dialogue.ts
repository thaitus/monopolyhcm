import {
  AI_DIALOGUES,
  MINH_DIALOGUES,
  type AiDialogueLine,
  type AiDialogueTrigger,
  type AiPersonalityId,
  type CharacterSkillId,
} from '../data';
import { nextInt, type GameAction, type GameState, type RngState } from '../core';

export function pickAiDialogue(
  personality: AiPersonalityId,
  trigger: AiDialogueTrigger,
  rng: RngState,
  characterId?: CharacterSkillId | string | null,
): { line: AiDialogueLine; rng: RngState } {
  const pool =
    characterId === 'player_main'
      ? MINH_DIALOGUES[trigger]
      : AI_DIALOGUES[personality][trigger];
  if (!pool || pool.length === 0) {
    return {
      line: { text: '...', expression: 'neutral' },
      rng,
    };
  }
  const pick = nextInt(rng, 0, pool.length - 1);
  return {
    line: pool[pick.value],
    rng: pick.rng,
  };
}

/**
 * Xác định câu thoại phù hợp nhất sau khi một AI thực hiện hành động.
 */
export function detectDialogueTrigger(
  action: GameAction,
  prevState: GameState,
  nextState: GameState,
  playerId: number,
): AiDialogueTrigger | null {
  if (nextState.phase === 'game_over' && nextState.winnerId === playerId) {
    return 'win';
  }

  const prevPlayer = prevState.players.find((p) => p.id === playerId);
  const nextPlayer = nextState.players.find((p) => p.id === playerId);
  if (!prevPlayer || !nextPlayer) return null;

  if (!prevPlayer.bankrupt && nextPlayer.bankrupt) {
    return 'bankrupt';
  }

  switch (action.type) {
    case 'buy_property':
      return 'buy';
    case 'decline_property':
      return 'decline';
    case 'place_bid': {
      // Kiểm tra xem sau cú trả giá này phiên đấu giá kết thúc và AI thắng không
      if (
        prevState.phase === 'auction' &&
        nextState.phase !== 'auction' &&
        prevState.pendingAuction &&
        nextState.properties[prevState.pendingAuction.tileIndex]?.ownerId === playerId
      ) {
        return 'auction_win';
      }
      return 'auction_bid';
    }
    case 'build_house':
      return 'build';
    case 'mortgage_property':
    case 'sell_building':
      return 'mortgage';
    case 'pay_jail_bail':
    case 'use_jail_card':
      return 'jail_leave';
    case 'propose_trade':
      return 'trade_propose';
    case 'accept_trade':
      return 'trade_accept';
    case 'reject_trade':
      return 'trade_reject';
    case 'use_active_skill':
      return 'skill';
    case 'declare_bankruptcy':
      return 'bankrupt';
    case 'roll_dice': {
      if (prevPlayer.inJail && !nextPlayer.inJail) return 'jail_leave';
      if (prevPlayer.inJail && nextPlayer.inJail) return 'jail_stay';
      if (!prevPlayer.inJail && nextPlayer.inJail) return 'jail_stay';

      const newLogs = nextState.log.slice(prevState.log.length);
      if (newLogs.some((l) => l.type === 'rent' && l.actorId === playerId)) {
        return 'rent_paid';
      }
      return 'roll';
    }
    default:
      return null;
  }
}
