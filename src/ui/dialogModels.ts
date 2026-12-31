import { BOARD_TILES, GAME_RULES, PROPERTY_GROUPS, type PropertyGroupId } from '../data';
import {
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  countOwnedInGroup,
  getDisplayNetWorth,
  getEffectiveUnmortgageCost,
  getMortgageValue,
  getPropertyGroupTiles,
  getSellBuildingRefund,
  getTile,
  groupHasBuildings,
  isPropertyTile,
  isPurchasableTile,
  validateTradeOffer,
  type DebtItem,
  type GameState,
  type TradeOffer,
} from '../core';

export interface AuctionBidHistoryItem {
  actorId: number | null;
  actorName: string;
  kind: 'bid' | 'pass' | 'start';
  amount?: number;
  message: string;
}

export type AuctionParticipantRole = 'bidding' | 'leader' | 'waiting' | 'passed' | 'bankrupt';

export interface AuctionParticipantStatus {
  playerId: number;
  name: string;
  cash: number;
  role: AuctionParticipantRole;
  isLeader: boolean;
  isCurrentBidder: boolean;
  isPassed: boolean;
  isBankrupt: boolean;
}

export interface AuctionViewModel {
  tileIndex: number;
  tileName: string;
  groupId: PropertyGroupId | null;
  groupLabel: string;
  color: string;
  listedPrice: number;
  baseRentLabel: string;
  highestBid: number;
  highestBidderId: number | null;
  highestBidderName: string | null;
  minBid: number;
  previewBid: number;
  priceDiffVsListed: number;
  cashAfterBid: number;
  canAffordBid: boolean;
  completesGroup: boolean;
  ownedInGroup: number;
  totalInGroup: number;
  isBankruptcyAuction: boolean;
  remainingQueueCount: number;
  participants: AuctionParticipantStatus[];
  history: AuctionBidHistoryItem[];
}

export function getTileAccentColor(tileIndex: number): string {
  const tile = getTile(tileIndex);
  if (tile.kind === 'property') return PROPERTY_GROUPS[tile.group].color;
  if (tile.kind === 'station') return '#334155';
  if (tile.kind === 'utility') return '#0284C7';
  if (tile.kind === 'tax') return '#DC2626';
  if (tile.kind === 'chance') return '#D97706';
  if (tile.kind === 'fate') return '#7C3AED';
  if (tile.kind === 'go') return '#16A34A';
  if (tile.kind === 'jail' || tile.kind === 'go_to_jail') return '#EA580C';
  return '#0EA5E9';
}

export function getTileGroupLabel(tileIndex: number): string {
  const tile = getTile(tileIndex);
  if (tile.kind === 'property') return `${PROPERTY_GROUPS[tile.group].name} (${tile.group})`;
  if (tile.kind === 'station') return 'Bến / Ga / Sân bay';
  if (tile.kind === 'utility') return 'Tiện ích thành phố';
  return 'Ô đặc biệt';
}

export function wouldCompleteGroup(
  state: GameState,
  playerId: number,
  incomingTileIndices: readonly number[],
  outgoingTileIndices: readonly number[] = [],
): PropertyGroupId[] {
  const outgoing = new Set(outgoingTileIndices);
  const incoming = new Set(incomingTileIndices);
  const touchedGroups = new Set<PropertyGroupId>();

  for (const idx of incomingTileIndices) {
    const tile = BOARD_TILES[idx];
    if (tile && isPropertyTile(tile)) touchedGroups.add(tile.group);
  }

  const completed: PropertyGroupId[] = [];
  for (const groupId of touchedGroups) {
    const groupTiles = getPropertyGroupTiles(groupId);
    const ownedBefore = groupTiles.every((t) => state.properties[t.index]?.ownerId === playerId);
    if (ownedBefore) continue;
    const ownedAfter = groupTiles.every((t) => {
      if (outgoing.has(t.index)) return false;
      if (incoming.has(t.index)) return true;
      return state.properties[t.index]?.ownerId === playerId;
    });
    if (ownedAfter) completed.push(groupId);
  }
  return completed;
}

export function buildAuctionViewModel(
  state: GameState,
  decisionPlayerId: number | null,
  customBidAmount?: number | null,
): AuctionViewModel | null {
  const auction = state.pendingAuction;
  if (state.phase !== 'auction' || !auction) return null;

  const tile = getTile(auction.tileIndex);
  const listedPrice = isPurchasableTile(tile) ? tile.price : 0;
  const minBid = auction.highestBid + GAME_RULES.auctionMinIncrement;
  const bidder =
    decisionPlayerId !== null ? state.players.find((p) => p.id === decisionPlayerId) ?? null : null;
  const leader =
    auction.highestBidderId !== null
      ? state.players.find((p) => p.id === auction.highestBidderId) ?? null
      : null;

  const rawPreview =
    customBidAmount !== undefined && customBidAmount !== null && Number.isFinite(customBidAmount)
      ? Math.floor(customBidAmount)
      : minBid;
  const previewBid = Math.max(minBid, rawPreview);
  const bidderCash = bidder?.cash ?? 0;

  let baseRentLabel = '—';
  let groupId: PropertyGroupId | null = null;
  let ownedInGroup = 0;
  let totalInGroup = 0;
  let completesGroup = false;

  if (isPropertyTile(tile)) {
    groupId = tile.group;
    baseRentLabel = `Thuê đất: ${tile.rents[0]} tr (đủ nhóm ${tile.rents[0] * GAME_RULES.monopolyUnbuiltRentMultiplier} tr) • Cao ốc: ${tile.rents[5]} tr`;
    totalInGroup = getPropertyGroupTiles(tile.group).length;
    if (bidder) {
      ownedInGroup = countOwnedInGroup(state, bidder.id, tile.group);
      completesGroup = wouldCompleteGroup(state, bidder.id, [tile.index]).length > 0;
    }
  } else if (tile.kind === 'station') {
    baseRentLabel = `Thuê theo số trạm: ${GAME_RULES.stationRents.join(' / ')} tr`;
    totalInGroup = 4;
    if (bidder) {
      ownedInGroup = BOARD_TILES.filter(
        (t) => t.kind === 'station' && state.properties[t.index]?.ownerId === bidder.id,
      ).length;
    }
  } else if (tile.kind === 'utility') {
    baseRentLabel = `Thuê: xúc xắc × ${GAME_RULES.utilityMultipliers[0]} (đủ 2 ô × ${GAME_RULES.utilityMultipliers[1]})`;
    totalInGroup = 2;
    if (bidder) {
      ownedInGroup = BOARD_TILES.filter(
        (t) => t.kind === 'utility' && state.properties[t.index]?.ownerId === bidder.id,
      ).length;
    }
  }

  const participants: AuctionParticipantStatus[] = state.players.map((p) => {
    const isLeader = auction.highestBidderId === p.id;
    const isCurrentBidder = decisionPlayerId === p.id && !p.bankrupt;
    const isPassed = auction.passedBidderIds.includes(p.id);
    let role: AuctionParticipantRole = 'waiting';
    if (p.bankrupt) role = 'bankrupt';
    else if (isPassed) role = 'passed';
    else if (isCurrentBidder) role = 'bidding';
    else if (isLeader) role = 'leader';

    return {
      playerId: p.id,
      name: p.name,
      cash: p.cash,
      role,
      isLeader,
      isCurrentBidder,
      isPassed,
      isBankrupt: p.bankrupt,
    };
  });

  // Lấy lịch sử đấu giá của đúng phiên hiện tại từ state.log (không đụng src/core)
  const history: AuctionBidHistoryItem[] = [];
  for (let i = state.log.length - 1; i >= 0; i -= 1) {
    const entry = state.log[i];
    if (entry.type !== 'auction' || entry.tileIndex !== auction.tileIndex) continue;
    if (entry.message.startsWith('Bắt đầu đấu giá')) {
      history.unshift({
        actorId: null,
        actorName: 'Hệ thống',
        kind: 'start',
        message: entry.message,
      });
      break;
    }
    const actor =
      entry.actorId !== undefined ? state.players.find((p) => p.id === entry.actorId) : undefined;
    if (entry.message.includes('trả giá')) {
      history.unshift({
        actorId: entry.actorId ?? null,
        actorName: actor?.name ?? 'Người chơi',
        kind: 'bid',
        amount: entry.amount,
        message: entry.message,
      });
    } else if (entry.message.includes('bỏ lượt')) {
      history.unshift({
        actorId: entry.actorId ?? null,
        actorName: actor?.name ?? 'Người chơi',
        kind: 'pass',
        message: entry.message,
      });
    }
  }

  return {
    tileIndex: auction.tileIndex,
    tileName: tile.name,
    groupId,
    groupLabel: getTileGroupLabel(auction.tileIndex),
    color: getTileAccentColor(auction.tileIndex),
    listedPrice,
    baseRentLabel,
    highestBid: auction.highestBid,
    highestBidderId: auction.highestBidderId,
    highestBidderName: leader?.name ?? null,
    minBid,
    previewBid,
    priceDiffVsListed: previewBid - listedPrice,
    cashAfterBid: bidderCash - previewBid,
    canAffordBid: Boolean(bidder && previewBid >= minBid && previewBid <= bidder.cash),
    completesGroup,
    ownedInGroup,
    totalInGroup,
    isBankruptcyAuction: auction.isBankruptcyAuction,
    remainingQueueCount: state.pendingBankAuctionQueue.length,
    participants,
    history,
  };
}

export interface TradeTileValueInfo {
  tileIndex: number;
  name: string;
  price: number;
  equityValue: number;
  mortgaged: boolean;
  color: string;
  groupLabel: string;
}

export interface TradeSidePreview {
  playerId: number;
  playerName: string;
  cashBefore: number;
  cashAfter: number;
  netCashDelta: number;
  giveCash: number;
  receiveCash: number;
  giveTiles: TradeTileValueInfo[];
  receiveTiles: TradeTileValueInfo[];
  giveJailCards: number;
  receiveJailCards: number;
  giveEquityTotal: number;
  receiveEquityTotal: number;
  netWorthDelta: number;
  completesGroups: PropertyGroupId[];
}

export interface TradePreview {
  validation: { ok: true } | { ok: false; error: string };
  from: TradeSidePreview;
  to: TradeSidePreview;
}

function tileEquity(state: GameState, tileIndex: number): number {
  const tile = getTile(tileIndex);
  if (!isPurchasableTile(tile)) return 0;
  const prop = state.properties[tileIndex];
  return prop?.mortgaged ? getMortgageValue(tileIndex) : tile.price;
}

function buildTileInfo(state: GameState, tileIndex: number): TradeTileValueInfo {
  const tile = getTile(tileIndex);
  const prop = state.properties[tileIndex];
  return {
    tileIndex,
    name: tile.name,
    price: isPurchasableTile(tile) ? tile.price : 0,
    equityValue: tileEquity(state, tileIndex),
    mortgaged: Boolean(prop?.mortgaged),
    color: getTileAccentColor(tileIndex),
    groupLabel: getTileGroupLabel(tileIndex),
  };
}

export function buildTradePreview(state: GameState, offer: TradeOffer): TradePreview {
  const fromPlayer = state.players.find((p) => p.id === offer.fromPlayerId)!;
  const toPlayer = state.players.find((p) => p.id === offer.toPlayerId)!;

  const offerTiles = offer.offerTileIndices.map((idx) => buildTileInfo(state, idx));
  const requestTiles = offer.requestTileIndices.map((idx) => buildTileInfo(state, idx));

  const offerTileEquity = offerTiles.reduce((sum, t) => sum + t.equityValue, 0);
  const requestTileEquity = requestTiles.reduce((sum, t) => sum + t.equityValue, 0);

  const fromGiveEquity = offer.offerCash + offerTileEquity;
  const fromReceiveEquity = offer.requestCash + requestTileEquity;

  const fromNetCash = offer.requestCash - offer.offerCash;
  const toNetCash = -fromNetCash;

  const validation = validateTradeOffer(state, offer.fromPlayerId, offer);

  return {
    validation,
    from: {
      playerId: fromPlayer.id,
      playerName: fromPlayer.name,
      cashBefore: fromPlayer.cash,
      cashAfter: fromPlayer.cash + fromNetCash,
      netCashDelta: fromNetCash,
      giveCash: offer.offerCash,
      receiveCash: offer.requestCash,
      giveTiles: offerTiles,
      receiveTiles: requestTiles,
      giveJailCards: offer.offerJailCards,
      receiveJailCards: offer.requestJailCards,
      giveEquityTotal: fromGiveEquity,
      receiveEquityTotal: fromReceiveEquity,
      netWorthDelta: fromReceiveEquity - fromGiveEquity,
      completesGroups: wouldCompleteGroup(
        state,
        fromPlayer.id,
        offer.requestTileIndices,
        offer.offerTileIndices,
      ),
    },
    to: {
      playerId: toPlayer.id,
      playerName: toPlayer.name,
      cashBefore: toPlayer.cash,
      cashAfter: toPlayer.cash + toNetCash,
      netCashDelta: toNetCash,
      giveCash: offer.requestCash,
      receiveCash: offer.offerCash,
      giveTiles: requestTiles,
      receiveTiles: offerTiles,
      giveJailCards: offer.requestJailCards,
      receiveJailCards: offer.offerJailCards,
      giveEquityTotal: fromReceiveEquity,
      receiveEquityTotal: fromGiveEquity,
      netWorthDelta: fromGiveEquity - fromReceiveEquity,
      completesGroups: wouldCompleteGroup(
        state,
        toPlayer.id,
        offer.offerTileIndices,
        offer.requestTileIndices,
      ),
    },
  };
}

export interface AssetRowModel {
  tileIndex: number;
  name: string;
  groupId: PropertyGroupId | null;
  groupLabel: string;
  color: string;
  ownedInGroup: number;
  totalInGroup: number;
  price: number;
  houses: number;
  hasHotel: boolean;
  mortgaged: boolean;
  mortgageValue: number;
  unmortgageCost: number;
  sellBuildingRefund: number;
  canSellBuilding: boolean;
  sellDisabledReason: string | null;
  canMortgage: boolean;
  mortgageDisabledReason: string | null;
  canUnmortgage: boolean;
  unmortgageDisabledReason: string | null;
  hasGroupBuildings: boolean;
}

export interface AssetSummaryModel {
  playerId: number;
  playerName: string;
  cash: number;
  netWorth: number;
  totalOwned: number;
  mortgagedCount: number;
  immediateMortgageTotal: number;
  totalBuildingRefund: number;
  maxLiquidatableCash: number;
  totalUnmortgageCost: number;
  rows: AssetRowModel[];
}

export function buildAssetSummary(state: GameState, playerId: number): AssetSummaryModel {
  const player = state.players.find((p) => p.id === playerId)!;
  const rows: AssetRowModel[] = [];
  let mortgagedCount = 0;
  let immediateMortgageTotal = 0;
  let totalBuildingRefund = 0;
  let unmortgagedValueAfterSelling = 0;
  let totalUnmortgageCost = 0;

  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;

    const mortgageValue = getMortgageValue(tile.index);
    const unmortgageCost = getEffectiveUnmortgageCost(state, playerId, tile.index);
    const sellBuildingRefund = isPropertyTile(tile) ? getSellBuildingRefund(tile.index) : 0;
    const sellCheck = isPropertyTile(tile)
      ? canSellBuildingOnTile(state, playerId, tile.index)
      : { ok: false as const, error: 'Ô này không có nhà.' };
    const mortCheck = canMortgageTile(state, playerId, tile.index);
    const unmortCheck = canUnmortgageTile(state, playerId, tile.index);

    if (prop.mortgaged) {
      mortgagedCount += 1;
      totalUnmortgageCost += unmortgageCost;
    } else {
      unmortgagedValueAfterSelling += mortgageValue;
      if (mortCheck.ok) {
        immediateMortgageTotal += mortgageValue;
      }
    }

    if (isPropertyTile(tile)) {
      const units = prop.hasHotel ? GAME_RULES.maxHousesPerProperty + 1 : prop.houses;
      totalBuildingRefund += units * sellBuildingRefund;
    }

    let ownedInGroup = 0;
    let totalInGroup = 0;
    let hasGroupBuildings = false;
    if (isPropertyTile(tile)) {
      totalInGroup = getPropertyGroupTiles(tile.group).length;
      ownedInGroup = countOwnedInGroup(state, playerId, tile.group);
      hasGroupBuildings = groupHasBuildings(state, tile.group);
    } else if (tile.kind === 'station') {
      totalInGroup = 4;
      ownedInGroup = BOARD_TILES.filter(
        (t) => t.kind === 'station' && state.properties[t.index]?.ownerId === playerId,
      ).length;
    } else if (tile.kind === 'utility') {
      totalInGroup = 2;
      ownedInGroup = BOARD_TILES.filter(
        (t) => t.kind === 'utility' && state.properties[t.index]?.ownerId === playerId,
      ).length;
    }

    rows.push({
      tileIndex: tile.index,
      name: tile.name,
      groupId: isPropertyTile(tile) ? tile.group : null,
      groupLabel: getTileGroupLabel(tile.index),
      color: getTileAccentColor(tile.index),
      ownedInGroup,
      totalInGroup,
      price: tile.price,
      houses: prop.houses,
      hasHotel: prop.hasHotel,
      mortgaged: prop.mortgaged,
      mortgageValue,
      unmortgageCost,
      sellBuildingRefund,
      canSellBuilding: sellCheck.ok,
      sellDisabledReason: sellCheck.ok ? null : sellCheck.error,
      canMortgage: mortCheck.ok,
      mortgageDisabledReason: mortCheck.ok ? null : mortCheck.error,
      canUnmortgage: unmortCheck.ok,
      unmortgageDisabledReason: unmortCheck.ok ? null : unmortCheck.error,
      hasGroupBuildings,
    });
  }

  return {
    playerId: player.id,
    playerName: player.name,
    cash: player.cash,
    netWorth: getDisplayNetWorth(state, player.id),
    totalOwned: rows.length,
    mortgagedCount,
    immediateMortgageTotal,
    totalBuildingRefund,
    maxLiquidatableCash: totalBuildingRefund + unmortgagedValueAfterSelling,
    totalUnmortgageCost,
    rows,
  };
}

export interface BankruptcyPreview {
  debtorId: number;
  debtorName: string;
  creditorId: number | null;
  creditorName: string;
  isBankCreditor: boolean;
  debtAmount: number;
  debtReason: string;
  cashBefore: number;
  buildingRefund: number;
  totalCashLost: number;
  tiles: Array<{
    tileIndex: number;
    name: string;
    color: string;
    mortgaged: boolean;
    houses: number;
    hasHotel: boolean;
  }>;
  jailFreeCardCount: number;
  maxCashIfLiquidated: number;
  canAvoidBankruptcy: boolean;
  remainingPlayersAfter: number;
}

export function buildBankruptcyPreview(
  state: GameState,
  debtorId: number,
  debt: DebtItem,
): BankruptcyPreview {
  const debtor = state.players.find((p) => p.id === debtorId)!;
  const creditor =
    debt.creditorId !== null ? state.players.find((p) => p.id === debt.creditorId) ?? null : null;
  const assetSummary = buildAssetSummary(state, debtorId);

  const tiles = assetSummary.rows.map((r) => ({
    tileIndex: r.tileIndex,
    name: r.name,
    color: r.color,
    mortgaged: r.mortgaged,
    houses: r.houses,
    hasHotel: r.hasHotel,
  }));

  const maxCashIfLiquidated = debtor.cash + assetSummary.maxLiquidatableCash;
  const aliveOthers = state.players.filter((p) => !p.bankrupt && p.id !== debtorId).length;

  return {
    debtorId: debtor.id,
    debtorName: debtor.name,
    creditorId: creditor?.id ?? null,
    creditorName: creditor?.name ?? 'Ngân hàng',
    isBankCreditor: creditor === null,
    debtAmount: debt.amount,
    debtReason: debt.reason,
    cashBefore: debtor.cash,
    buildingRefund: assetSummary.totalBuildingRefund,
    totalCashLost: Math.max(0, debtor.cash + assetSummary.totalBuildingRefund),
    tiles,
    jailFreeCardCount: debtor.jailFreeCards.length,
    maxCashIfLiquidated,
    canAvoidBankruptcy: maxCashIfLiquidated >= debt.amount,
    remainingPlayersAfter: aliveOthers,
  };
}

/**
 * Quyết định có cần xóa DOM hộp thoại khi không còn pha modal nào đang mở.
 * Đảm bảo modal luôn được dọn ngay cả khi signature đã bị reset trước khi render.
 */
export function shouldClearModalHost(signature: string, hasModalContent: boolean): boolean {
  return signature !== '' || hasModalContent;
}

const HIDE_DRAWER_PHASES = new Set<GameState['phase']>([
  'step_adjust',
  'rent_decision',
  'tactic_choice',
  'auction',
  'debt',
  'trade_response',
  'game_over',
]);

/**
 * Quyết định có phải ẩn popup chi tiết ô đất khi có modal/hội thoại/setup/thành tích che phía trên.
 */
export function shouldHideTileDrawer(params: {
  selectedTileIndex: number | null;
  phase: GameState['phase'];
  hasBlockingOverlay: boolean;
}): boolean {
  return (
    params.selectedTileIndex === null ||
    params.hasBlockingOverlay ||
    HIDE_DRAWER_PHASES.has(params.phase)
  );
}

const SHORT_TILE_NAMES: Record<number, string> = {
  1: 'Củ Chi',
  3: 'Nhà Bè',
  5: 'BX M.Đông',
  6: 'Hóc Môn',
  8: 'Q.12',
  9: 'Bình Tân',
  11: 'Gò Vấp',
  12: 'Điện lực',
  13: 'Tân Bình',
  14: 'Tân Phú',
  15: 'BX M.Tây',
  16: 'Q.8',
  18: 'Q.6',
  19: 'Chợ Lớn',
  21: 'B.Thạnh',
  23: 'P.Nhuận',
  24: 'Q.10',
  25: 'Ga SG',
  26: 'Thảo Điền',
  27: 'Thủ Thiêm',
  28: 'Cấp nước',
  29: 'PMH',
  31: 'Hồ Rùa',
  32: 'Bùi Viện',
  34: 'B.Thành',
  35: 'SB TSN',
  37: 'Đ.Khởi',
  39: 'N.Huệ',
};

/** Tên ngắn gọn cho chip bất động sản trên thẻ người chơi. */
export function getShortTileName(tileIndex: number): string {
  return SHORT_TILE_NAMES[tileIndex] ?? BOARD_TILES[tileIndex]?.name ?? `#${tileIndex}`;
}

/** Tính trạng thái hợp lệ cho ô nhập giá đấu (dùng cập nhật tại chỗ, không thay innerHTML). */
export function computeAuctionBidValidation(
  minBid: number,
  listedPrice: number,
  playerCash: number,
  rawValue: number,
): {
  bid: number;
  valid: boolean;
  priceDiff: number;
  cashAfter: number;
  errorText: string | null;
} {
  const bid = Number.isFinite(rawValue) ? Math.floor(rawValue) : minBid;
  const isInt = Number.isFinite(rawValue) && Number.isInteger(rawValue);
  const valid = isInt && bid >= minBid && bid <= playerCash;
  let errorText: string | null = null;
  if (!valid) {
    if (playerCash < minBid) {
      errorText = `Bạn chỉ có ${playerCash.toLocaleString('vi-VN')} tr, không đủ mức tối thiểu ${minBid} tr.`;
    } else if (bid < minBid) {
      errorText = `Giá đặt tối thiểu là ${minBid} tr.`;
    } else if (bid > playerCash) {
      errorText = `Giá đặt ${bid} tr vượt quá tiền mặt ${playerCash.toLocaleString('vi-VN')} tr.`;
    } else {
      errorText = 'Giá đặt phải là số nguyên dương.';
    }
  }
  return {
    bid,
    valid,
    priceDiff: bid - listedPrice,
    cashAfter: playerCash - bid,
    errorText,
  };
}

/** Thẻ Cơ hội / Khí vận tự động đóng khi sang lượt mới mà không rút thẻ mới. */
export function shouldAutoCloseCardOnTurnChange(
  prevTurn: number,
  nextTurn: number,
  drewNewCard: boolean,
): boolean {
  return nextTurn !== prevTurn && !drewNewCard;
}

