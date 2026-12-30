import {
  BOARD_TILES,
  CITY_EVENTS,
  CITY_EVENT_IDS,
  EVENT_RULES,
  PROPERTY_GROUPS,
  type CityEventId,
  type PropertyGroupId,
} from '../data';
import { getEffectiveEventIntervalRounds } from './campaign';
import { roundMoney } from './money';
import { nextInt } from './rng';
import type { ActiveCityEventState, GameState, UpcomingCityEventState } from './types';

const ALL_GROUP_IDS: readonly PropertyGroupId[] = [
  'N1',
  'N2',
  'N3',
  'N4',
  'N5',
  'N6',
  'N7',
  'N8',
] as const;

export interface ResolvedCityEventInfo {
  eventId: CityEventId;
  name: string;
  icon: string;
  effectSummary: string;
  description: string;
  targetGroup: PropertyGroupId | null;
  startRound: number;
  endRound: number;
  remainingRounds: number;
  startsInRounds: number;
}

export function formatCityEventEffect(
  eventId: CityEventId,
  targetGroup: PropertyGroupId | null,
): string {
  const cfg = CITY_EVENTS[eventId];
  if (eventId === 'flood' && targetGroup) {
    const groupName = PROPERTY_GROUPS[targetGroup].name;
    return `Nhóm ${targetGroup} (${groupName}) giảm 50% tiền thuê`;
  }
  return cfg.effectSummary;
}

export function getActiveCityEventInfo(state: GameState): ResolvedCityEventInfo | null {
  if (!state.eventsEnabled || !state.activeCityEvent) return null;
  const ev = state.activeCityEvent;
  const cfg = CITY_EVENTS[ev.eventId];
  const remaining = Math.max(0, ev.endRound - state.round + 1);
  return {
    eventId: ev.eventId,
    name: cfg.name,
    icon: cfg.icon,
    effectSummary: formatCityEventEffect(ev.eventId, ev.targetGroup),
    description: cfg.description,
    targetGroup: ev.targetGroup,
    startRound: ev.startRound,
    endRound: ev.endRound,
    remainingRounds: remaining,
    startsInRounds: 0,
  };
}

export function getUpcomingCityEventInfo(state: GameState): ResolvedCityEventInfo | null {
  if (!state.eventsEnabled || !state.upcomingCityEvent) return null;
  const ev = state.upcomingCityEvent;
  const cfg = CITY_EVENTS[ev.eventId];
  const startsIn = Math.max(0, ev.startRound - state.round);
  return {
    eventId: ev.eventId,
    name: cfg.name,
    icon: cfg.icon,
    effectSummary: formatCityEventEffect(ev.eventId, ev.targetGroup),
    description: cfg.description,
    targetGroup: ev.targetGroup,
    startRound: ev.startRound,
    endRound: ev.endRound,
    remainingRounds: EVENT_RULES.durationRounds,
    startsInRounds: startsIn,
  };
}

export function getNextEventAnnouncementRound(currentRound: number, intervalOverride?: number): number {
  const interval = intervalOverride ?? EVENT_RULES.intervalRounds;
  const ahead = EVENT_RULES.warningRoundsAhead;
  for (let r = Math.max(1, currentRound); r < currentRound + interval + 2; r += 1) {
    if ((r + ahead) % interval === 0) return r;
  }
  return currentRound + interval;
}

/**
 * Hệ số nhân tiền thuê do sự kiện thành phố đang diễn ra tác động lên `tileIndex`.
 * Khi tắt sự kiện hoặc không có sự kiện phù hợp -> trả về 1.
 */
export function getEventRentMultiplier(state: GameState, tileIndex: number): number {
  if (!state.eventsEnabled || !state.activeCityEvent) return 1;
  const ev = state.activeCityEvent;
  const cfg = CITY_EVENTS[ev.eventId];
  if (!cfg.rentMultiplier) return 1;

  const tile = BOARD_TILES[tileIndex];
  if (!tile) return 1;

  if (cfg.affectsStations && tile.kind === 'station') {
    return cfg.rentMultiplier;
  }
  if (tile.kind === 'property') {
    if (cfg.needsTargetGroup && ev.targetGroup === tile.group) {
      return cfg.rentMultiplier;
    }
    if (cfg.targetGroups && cfg.targetGroups.includes(tile.group)) {
      return cfg.rentMultiplier;
    }
  }
  return 1;
}

export function getEventBuildCostMultiplier(state: GameState): number {
  if (!state.eventsEnabled || !state.activeCityEvent) return 1;
  const cfg = CITY_EVENTS[state.activeCityEvent.eventId];
  return cfg.buildCostMultiplier ?? 1;
}

export function getEventPurchaseDiscount(
  state: GameState,
  basePrice: number,
): { discount: number; label: string | null } {
  if (!state.eventsEnabled || !state.activeCityEvent || basePrice <= 0) {
    return { discount: 0, label: null };
  }
  const cfg = CITY_EVENTS[state.activeCityEvent.eventId];
  if (!cfg.buyDiscountRate || !cfg.buyDiscountMax) {
    return { discount: 0, label: null };
  }
  const raw = roundMoney(basePrice * cfg.buyDiscountRate);
  const discount = Math.min(cfg.buyDiscountMax, raw, basePrice);
  return { discount, label: cfg.name };
}

/**
 * Cập nhật lịch sự kiện thành phố mỗi khi sang vòng mới.
 * TUYỆT ĐỐI KHÔNG tiêu thụ `state.rng` khi `state.eventsEnabled === false`.
 * Đảm bảo sự kiện không bao giờ chồng nhau: báo trước 1 vòng -> diễn ra 2 vòng -> nghỉ 2 vòng.
 */
export function updateCityEventsForNewRound(state: GameState): void {
  if (!state.eventsEnabled) return;

  const pushEventLog = (message: string): void => {
    state.log.push({
      turn: state.turn,
      round: state.round,
      type: 'event',
      message,
    });
  };

  // 1. Kết thúc sự kiện đang diễn ra nếu đã hết thời hạn
  if (state.activeCityEvent && state.round > state.activeCityEvent.endRound) {
    const ended = state.activeCityEvent;
    const endedCfg = CITY_EVENTS[ended.eventId];
    state.activeCityEvent = null;
    pushEventLog(`Sự kiện thành phố "${endedCfg.name}" đã kết thúc.`);
  }

  // 2. Kích hoạt sự kiện đã báo trước khi tới vòng bắt đầu (chỉ khi không có sự kiện khác đang chạy)
  if (
    !state.activeCityEvent &&
    state.upcomingCityEvent &&
    state.round >= state.upcomingCityEvent.startRound
  ) {
    const nextEv: ActiveCityEventState = {
      eventId: state.upcomingCityEvent.eventId,
      targetGroup: state.upcomingCityEvent.targetGroup,
      startRound: state.upcomingCityEvent.startRound,
      endRound: state.upcomingCityEvent.endRound,
    };
    state.activeCityEvent = nextEv;
    state.upcomingCityEvent = null;
    state.lastCityEventId = nextEv.eventId;

    const cfg = CITY_EVENTS[nextEv.eventId];
    const effect = formatCityEventEffect(nextEv.eventId, nextEv.targetGroup);
    pushEventLog(
      `${cfg.icon} Sự kiện bắt đầu: ${cfg.name} — ${effect} (kéo dài ${EVENT_RULES.durationRounds} vòng, đến hết Vòng ${nextEv.endRound}).`,
    );
  }

  // 3. Báo trước 1 vòng trước các mốc định kỳ (mặc định 5 vòng; C3 chiến dịch là 4 vòng)
  const intervalRounds = getEffectiveEventIntervalRounds(state);
  if (
    !state.activeCityEvent &&
    !state.upcomingCityEvent &&
    (state.round + EVENT_RULES.warningRoundsAhead) % intervalRounds === 0
  ) {
    const pool =
      CITY_EVENT_IDS.length > 1 && state.lastCityEventId
        ? CITY_EVENT_IDS.filter((id) => id !== state.lastCityEventId)
        : CITY_EVENT_IDS;

    const pick = nextInt(state.rng, 0, pool.length - 1);
    state.rng = pick.rng;
    const eventId = pool[pick.value];
    const cfg = CITY_EVENTS[eventId];

    let targetGroup: PropertyGroupId | null = null;
    if (cfg.needsTargetGroup) {
      const gPick = nextInt(state.rng, 0, ALL_GROUP_IDS.length - 1);
      state.rng = gPick.rng;
      targetGroup = ALL_GROUP_IDS[gPick.value];
    }

    const startRound = state.round + EVENT_RULES.warningRoundsAhead;
    const endRound = startRound + EVENT_RULES.durationRounds - 1;
    const upcoming: UpcomingCityEventState = {
      eventId,
      targetGroup,
      startRound,
      endRound,
    };
    state.upcomingCityEvent = upcoming;

    const effect = formatCityEventEffect(eventId, targetGroup);
    pushEventLog(
      `📢 Báo trước Vòng ${startRound}: ${cfg.icon} ${cfg.name} — ${effect} (kéo dài ${EVENT_RULES.durationRounds} vòng).`,
    );
  }
}
