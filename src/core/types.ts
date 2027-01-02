import type {
  CampaignChapterId,
  CharacterSkillId,
  CityEventId,
  DeckType,
  PropertyGroupId,
  TacticCardId,
} from '../data';
import type { RngState } from './rng';

export type TurnPhase =
  | 'pre_roll'
  | 'step_adjust'
  | 'rent_decision'
  | 'tactic_choice'
  | 'buy_decision'
  | 'auction'
  | 'debt'
  | 'post_roll'
  | 'trade_response'
  | 'game_over';

export interface ActiveBuyDiscount {
  tileIndex: number;
  discountRate: number;
  maxDiscount: number;
  label: string;
}

export interface DeferredDebtState {
  amount: number;
  creditorId: number | null;
  reason: string;
  dueRound: number;
}

export interface ActiveCityEventState {
  eventId: CityEventId;
  targetGroup: PropertyGroupId | null;
  startRound: number;
  endRound: number;
}

export interface UpcomingCityEventState {
  eventId: CityEventId;
  targetGroup: PropertyGroupId | null;
  startRound: number;
  endRound: number;
}

export interface PendingStepAdjustState {
  playerId: number;
  dice: [number, number];
  baseSteps: number;
  wasJailRelease: boolean;
}

export interface PendingRentDecisionState {
  payerId: number;
  ownerId: number;
  tileIndex: number;
  fullRent: number;
  halfRent: number;
  reason: string;
}

export interface PendingTacticOfferState {
  playerId: number;
  options: TacticCardId[];
  /** Lá trúng thưởng quyết định trước bằng state.rng khi mở hòm kiểu CS2. */
  wonCardId?: TacticCardId;
  /** Seed cục bộ dựng dải thẻ quay hòm (không làm thay đổi state.rng). */
  reelSeed?: number;
  /** Độ lệch dừng ngẫu nhiên trong ô trúng thưởng ([-0.36..+0.36]). */
  landingOffset?: number;
}

export interface PendingLandingAfterTacticState {
  playerId: number;
  diceTotal: number;
  stationMultiplier?: number;
  utilityMultiplierOverride?: number;
  rollUtilityDice?: boolean;
  depth: number;
}

export interface PlayerState {
  id: number;
  name: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  consecutiveDoubles: number;
  jailFreeCards: DeckType[];
  bankrupt: boolean;
  bankruptTo: number | null;
  skillId: CharacterSkillId | null;
  skillCooldownReadyRound: number;
  buyDiscountExpiresRound: number | null;
  activeBuyDiscount: ActiveBuyDiscount | null;
  bonusRollQueued: boolean;
  tacticCards: TacticCardId[];
  deferredDebt: DeferredDebtState | null;
}

export interface PropertyState {
  ownerId: number | null;
  houses: number; // 0..4
  hasHotel: boolean;
  mortgaged: boolean;
}

export interface BankState {
  houses: number;
  hotels: number;
}

export interface DeckState {
  chance: string[];
  chanceDiscard: string[];
  fate: string[];
  fateDiscard: string[];
}

export interface AuctionState {
  tileIndex: number;
  highestBid: number;
  highestBidderId: number | null;
  activeBidderIds: number[];
  turnCursor: number;
  passedBidderIds: number[];
  isBankruptcyAuction: boolean;
  resumePhase: Exclude<TurnPhase, 'auction' | 'game_over'>;
}

export interface DebtItem {
  debtorId: number;
  creditorId: number | null; // null = ngân hàng
  amount: number;
  reason: string;
  fromDeferral?: boolean;
}

export interface TradeOffer {
  fromPlayerId: number;
  toPlayerId: number;
  offerCash: number;
  offerTileIndices: number[];
  offerJailCards: number;
  requestCash: number;
  requestTileIndices: number[];
  requestJailCards: number;
}

export interface PendingTradeState {
  offer: TradeOffer;
  resumePhase: Exclude<TurnPhase, 'trade_response' | 'game_over'>;
}

export interface PendingForcedJailMove {
  playerId: number;
  dice: [number, number];
}

export type GameLogType =
  | 'system'
  | 'dice'
  | 'move'
  | 'buy'
  | 'auction'
  | 'rent'
  | 'tax'
  | 'card'
  | 'jail'
  | 'build'
  | 'sell'
  | 'mortgage'
  | 'trade'
  | 'debt'
  | 'bankruptcy'
  | 'skill'
  | 'event'
  | 'tactic'
  | 'game_over';

export interface GameLogEntry {
  turn: number;
  round: number;
  type: GameLogType;
  actorId?: number;
  tileIndex?: number;
  amount?: number;
  message: string;
}

export type CampaignOutcome = 'ongoing' | 'win' | 'lose_bankrupt' | 'lose_timeout';

export interface CampaignGameState {
  chapterId: CampaignChapterId;
  humanPlayerId: number;
  targetNetWorth: number;
  maxRounds: number;
  outcome: CampaignOutcome;
  endReason: string | null;
}

export interface GameState {
  rng: RngState;
  round: number;
  turn: number;
  activePlayerIndex: number;
  phase: TurnPhase;
  hasRolled: boolean;
  extraRollEarned: boolean;
  lastDice: [number, number] | null;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  bank: BankState;
  decks: DeckState;
  pendingBuyTileIndex: number | null;
  pendingAuction: AuctionState | null;
  pendingBankAuctionQueue: number[];
  pendingDebts: DebtItem[];
  debtResumePhase: Exclude<TurnPhase, 'debt' | 'game_over'> | null;
  debtResumePlayerIndex: number | null;
  pendingForcedJailMove: PendingForcedJailMove | null;
  pendingTrade: PendingTradeState | null;
  lastDrawnCardId: string | null;
  skillsEnabled: boolean;
  eventsEnabled: boolean;
  tacticsEnabled: boolean;
  activeCityEvent: ActiveCityEventState | null;
  upcomingCityEvent: UpcomingCityEventState | null;
  lastCityEventId: CityEventId | null;
  pendingStepAdjust: PendingStepAdjustState | null;
  pendingRentDecision: PendingRentDecisionState | null;
  pendingTacticOffer: PendingTacticOfferState | null;
  pendingLandingAfterTactic: PendingLandingAfterTacticState | null;
  campaign?: CampaignGameState | null;
  winnerId: number | null;
  log: GameLogEntry[];
}

export type GameAction =
  | { type: 'roll_dice' }
  | { type: 'choose_step_adjust'; delta: -1 | 0 | 1 }
  | { type: 'pay_rent_full' }
  | { type: 'use_tactic_half_rent' }
  | { type: 'use_tactic_free_rent' }
  | { type: 'use_tactic_defer_debt' }
  | { type: 'use_tactic_instant_cash' }
  | { type: 'use_tactic_go_to_station'; tileIndex: number }
  | { type: 'use_tactic_choose_dice'; total: number }
  | { type: 'use_tactic_free_house'; tileIndex: number }
  | { type: 'use_tactic_free_land'; tileIndex: number }
  | { type: 'pay_deferred_debt' }
  | { type: 'pick_tactic_card'; cardId: TacticCardId | null; replaceIndex?: number }
  | { type: 'pay_jail_bail' }
  | { type: 'use_jail_card'; deck?: DeckType }
  | { type: 'buy_property' }
  | { type: 'decline_property' }
  | { type: 'place_bid'; amount: number }
  | { type: 'pass_bid' }
  | { type: 'build_house'; tileIndex: number }
  | { type: 'sell_building'; tileIndex: number }
  | { type: 'mortgage_property'; tileIndex: number }
  | { type: 'unmortgage_property'; tileIndex: number }
  | { type: 'propose_trade'; offer: TradeOffer }
  | { type: 'accept_trade' }
  | { type: 'reject_trade' }
  | { type: 'pay_debt' }
  | { type: 'declare_bankruptcy' }
  | { type: 'use_active_skill' }
  | { type: 'end_turn' };

export type ActionResult =
  | { ok: true; state: GameState }
  | { ok: false; error: string; state: GameState };

export interface CreatePlayerInput {
  name: string;
  skillId?: CharacterSkillId | null;
}

export interface CreateGameOptions {
  seed: number;
  players: CreatePlayerInput[];
  skillsEnabled?: boolean;
  eventsEnabled?: boolean;
  tacticsEnabled?: boolean;
  campaignChapterId?: CampaignChapterId | null;
  campaignHumanPlayerId?: number;
}
