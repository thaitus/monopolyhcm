import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  AI_DIFFICULTIES,
  BOARD_TILES,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_CHAPTER_IDS,
  CAMPAIGN_ESTIMATION,
  CHARACTER_SKILLS,
  DEFAULT_CHARACTERS,
  GAME_RULES,
  PROPERTY_GROUPS,
  TACTIC_CARDS,
  TACTIC_RARITIES,
  TACTIC_RULES,
  TOKEN_BASES,
  TUTORIAL_TIP_MAP,
  type AchievementId,
  type AiDifficulty,
  type AiExpression,
  type AiPersonalityId,
  type CampaignChapterId,
  type CampaignDialogueLine,
  type CharacterConfig,
  type TacticCardId,
  type TileConfig,
  type TokenBaseId,
  type TutorialTipId,
} from '../data';
import {
  buildCrateReel,
  calculateRent,
  canBuildOnTile,
  canDeferCurrentDebt,
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  characterIdToAiPersonality,
  countOwnedFullGroups,
  countOwnedStations,
  countOwnedStationsAndUtilities,
  countPlayerBuildings,
  createDefaultSeatDrafts,
  findNearestTileIndex,
  getAchievementProgress,
  getActiveCityEventInfo,
  getCardById,
  getCharacterConfigById,
  getChuTuActiveSkillCash,
  getDecisionPlayerId,
  getDisplayNetWorth,
  getEffectiveBuildCost,
  getEffectivePurchasePrice,
  getEffectiveUnmortgageCost,
  getEventBuildCostMultiplier,
  getEventRentMultiplier,
  getMortgageValue,
  getSellBuildingRefund,
  getSkillCooldownRemaining,
  getStationTiles,
  getTile,
  getUpcomingCityEventInfo,
  isPropertyTile,
  isPurchasableTile,
  ownsFullGroup,
  swapSeatCharacter,
  validatePayDeferredDebt,
  validateUseActiveSkill,
  type CharacterId,
  type GameAction,
  type GameLogEntry,
  type GameState,
  type MatchTrackingState,
  type PlayerProgressState,
  type SavedSeatConfig,
  type SeatSetupDraft,
  type TradeOffer,
} from '../core';
import { getCharacterPortraitSrc } from '../assets/portraits';
import {
  HOTEL_ICON_URL,
  HOUSE_ICON_URL,
  fluentForSymbol,
  fluentImg,
  getGroupIconUrl,
  type FluentIconName,
} from '../assets/gameIcons';
import { CARD_SLOT_RECT } from '../game/layout';
import { getOwnedGroupSummaries, getUiPropertyGroupKey } from './layoutModels';
import { iconForSymbol, svgIcon } from '../assets/icons';
import {
  getAudioSettings,
  isSoundMuted,
  playAchievementSound,
  playCrateRevealSfx,
  playCrateSpinSound,
  setMusicMuted,
  setMusicVolume,
  setSfxMuted,
  setSfxVolume,
  setSoundMuted,
  stopCrateSpinSound,
} from './audio';
import {
  getNextCampaignChapterId,
  type CampaignProgress,
  type SaveSlotEntry,
  type SaveSlotId,
} from './storage';
import {
  buildAssetSummary,
  buildAuctionViewModel,
  buildBankruptcyPreview,
  buildTradePreview,
  computeAuctionBidValidation,
  getTileAccentColor,
  shouldClearModalHost,
  shouldHideTileDrawer,
} from './dialogModels';
import {
  createAnimationGuard,
  getSpeedButtonStates,
  interpolateCashValue,
  scaleAnimationDuration,
  type AnimationGuard,
} from '../game/animationGuard';

export interface TradeFeedbackState {
  partnerId: number;
  partnerName: string;
  closeness: 'close' | 'far';
  quote: string;
  hint: string;
}

export interface AiSlotConfig {
  isAi: boolean;
  personality: AiPersonalityId;
  difficulty: AiDifficulty;
}

export interface AiSpeechState {
  text: string;
  expression: AiExpression;
}

export interface StartGamePayload {
  names: string[];
  seed: number;
  slots: SavedSeatConfig[];
  skillsEnabled: boolean;
  eventsEnabled: boolean;
  tacticsEnabled: boolean;
  campaignChapterId?: CampaignChapterId | null;
}

export interface HudCallbacks {
  onStartGame: (payload: StartGamePayload) => void;
  onResumeSetupCancel: () => void;
  onAction: (playerId: number, action: GameAction) => void;
  onSelectTile: (tileIndex: number | null) => void;
  onNewGameRequest: () => void;
  onDismissCard: () => void;
  onSpeedChange: (speed: 1 | 2 | 4) => void;
  onSkipAnimationsChange: (skip: boolean) => void;
  onClearTradeFeedback: () => void;
  onListSaveSlots: () => SaveSlotEntry[];
  onSaveToSlot: (slotId: 1 | 2 | 3) => { ok: true } | { ok: false; error: string };
  onLoadFromSlot: (slotId: SaveSlotId) => { ok: true } | { ok: false; error: string };
  onDeleteSaveSlot: (slotId: SaveSlotId) => { ok: true } | { ok: false; error: string };
  onExportCurrentSave: () => { ok: true } | { ok: false; error: string };
  onExportSlotSave: (slotId: SaveSlotId) => { ok: true } | { ok: false; error: string };
  onImportSaveFile: (file: File) => Promise<{ ok: true } | { ok: false; error: string }>;
  onGetCampaignProgress: () => CampaignProgress;
  onGetPlayerProgress: () => PlayerProgressState;
  onSelectTokenBase: (baseId: TokenBaseId) => void;
  onDismissTutorialTip: (tipId: TutorialTipId) => void;
  onSetTutorialDisabled: (disabled: boolean) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} tr`;
}

function getTileColor(tile: TileConfig): string {
  if (tile.kind === 'property') {
    return PROPERTY_GROUPS[tile.group].color;
  }
  if (tile.kind === 'station') return '#334155';
  if (tile.kind === 'utility') return '#0284c7';
  if (tile.kind === 'tax') return '#dc2626';
  if (tile.kind === 'chance') return '#d97706';
  if (tile.kind === 'fate') return '#7c3aed';
  if (tile.kind === 'go') return '#16a34a';
  if (tile.kind === 'jail' || tile.kind === 'go_to_jail') return '#ea580c';
  return '#0ea5e9';
}

export class HudOverlay {
  private root: HTMLElement;
  private callbacks: HudCallbacks;
  private characters: readonly CharacterConfig[] = DEFAULT_CHARACTERS;
  private catalogPortraits: Record<string, string> = {};
  private avatarUris: string[] = [];
  private expressionAvatarUris: Record<AiExpression, string>[] = [];

  private leftPlayersHost!: HTMLElement;
  private rightPlayersHost!: HTMLElement;
  private logList!: HTMLElement;
  private logPopoverHost!: HTMLElement;
  private floatingLayer!: HTMLElement;
  private actionStatus!: HTMLElement;
  private actionButtons!: HTMLElement;
  private modalHost!: HTMLElement;
  private drawerHost!: HTMLElement;
  private toastHost!: HTMLElement;
  private eventHost!: HTMLElement;
  private campaignHost!: HTMLElement;
  private achievementPopupHost!: HTMLElement;
  private tutorialHost!: HTMLElement;

  private lastLogLength = 0;
  private logPopoverOpen = false;
  private logUnreadCount = 0;
  private lastCashByPlayer: number[] | null = null;
  private lastTurnForFloatingCash = -1;
  private cashAnimGen = 0;
  private rollingCashTimers = new Map<number, { rafId: number | null; guard: AnimationGuard }>();
  private gameOverReviewingBoard = false;
  private confettiCleanupTimer: number | null = null;
  private audioPopoverOpen = false;
  private activeCrateGuard: AnimationGuard | null = null;
  private activeTacticPicker: { playerId: number; cardId: TacticCardId } | null = null;
  private customBidAmount: number | null = null;
  private lastAuctionKey: string | null = null;
  private assetModalOpen = false;
  private tradeModalOpen = false;
  private tradeDraft: TradeOffer | null = null;
  private tradeFeedback: TradeFeedbackState | null = null;
  private skillConfirmOpen = false;
  private bankruptcyConfirmOpen = false;
  private setupOpen = false;
  private setupCanCancel = false;
  private setupSeats: SeatSetupDraft[] = createDefaultSeatDrafts();
  private setupSkillsEnabled = true;
  private setupEventsEnabled = true;
  private setupTacticsEnabled = true;
  private setupSeed = Math.floor(100000 + Math.random() * 899999);
  private setupAdvancedOpen = false;
  private setupMode: 'free' | 'campaign' = 'free';
  private setupSelectedChapterId: CampaignChapterId = 'c1_suburbs';
  private setupCampaignCharId: CharacterId = 'player_main';
  private setupCampaignPlayerName = DEFAULT_CHARACTERS[0].defaultName;
  private pendingIntroPayload: StartGamePayload | null = null;
  private pendingIntroChapterId: CampaignChapterId | null = null;
  private pendingIntroLineIndex = 0;
  private lastNewlyUnlockedChapterId: CampaignChapterId | null = null;
  private saveModalOpen = false;
  private saveModalFromSetup = false;
  private saveModalFeedback: { kind: 'success' | 'error'; message: string } | null = null;
  private achievementsModalOpen = false;
  private achievementsModalFromSetup = false;
  private achievementsActiveTab: 'achievements' | 'cosmetics' = 'achievements';
  private achievementsFilter: 'all' | 'unlocked' | 'locked' = 'all';
  private achievementsSearch = '';
  private activeAchievementPopupId: AchievementId | null = null;
  private achievementPopupTimer: number | null = null;
  private lastMatchTracking: MatchTrackingState | null = null;
  private onSaveModalClosed: (() => void) | null = null;
  private modalRenderSignature = '';
  private lastSpeechMap: Record<number, AiSpeechState | undefined> = {};
  private lastPlayerConfigs: AiSlotConfig[] = [];
  private lastSpeedMultiplier: 1 | 2 | 4 = 1;
  private lastSkipAnimations = false;
  private lastRenderContext: {
    state: GameState;
    decisionPlayerId: number | null;
    busy: boolean;
    isAiTurn: boolean;
  } | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    for (const c of DEFAULT_CHARACTERS) {
      this.catalogPortraits[c.id] = getCharacterPortraitSrc(c, 256, 'neutral');
    }
    this.setPlayerCharacters(DEFAULT_CHARACTERS);
    this.buildShell();
  }

  setPlayerCharacters(characters: readonly CharacterConfig[]): void {
    this.characters = characters;
    const expressions: AiExpression[] = ['neutral', 'happy', 'smug', 'worried', 'angry', 'excited'];
    this.expressionAvatarUris = this.characters.map((c) => {
      const map = {} as Record<AiExpression, string>;
      for (const expr of expressions) {
        map[expr] = getCharacterPortraitSrc(c, 256, expr);
      }
      return map;
    });
    this.avatarUris = this.expressionAvatarUris.map((m) => m.neutral);
    this.lastLogLength = -1;
    this.logUnreadCount = 0;
    this.logPopoverOpen = false;
    this.updateLogPopoverVisibility();
  }

  isSaveModalOpen(): boolean {
    return this.saveModalOpen || this.achievementsModalOpen;
  }

  isBlockingModalOpen(): boolean {
    return (
      this.setupOpen ||
      this.pendingIntroPayload !== null ||
      this.saveModalOpen ||
      this.achievementsModalOpen ||
      this.assetModalOpen ||
      this.tradeModalOpen ||
      this.skillConfirmOpen ||
      this.bankruptcyConfirmOpen ||
      this.activeTacticPicker !== null
    );
  }

  closeAllOverlaysForLoadedGame(): void {
    this.setupOpen = false;
    this.pendingIntroPayload = null;
    this.pendingIntroChapterId = null;
    this.pendingIntroLineIndex = 0;
    this.saveModalOpen = false;
    this.saveModalFromSetup = false;
    this.saveModalFeedback = null;
    this.achievementsModalOpen = false;
    this.achievementsModalFromSetup = false;
    this.assetModalOpen = false;
    this.tradeModalOpen = false;
    this.tradeDraft = null;
    this.tradeFeedback = null;
    this.skillConfirmOpen = false;
    this.bankruptcyConfirmOpen = false;
    this.modalRenderSignature = '';
    this.modalHost.innerHTML = '';
    this.drawerHost.innerHTML = '';
    this.toastHost.innerHTML = '';
    this.lastLogLength = -1;
    this.lastCashByPlayer = null;
    this.lastTurnForFloatingCash = -1;
    this.gameOverReviewingBoard = false;
    this.activeTacticPicker = null;
    this.activeCrateGuard?.finish();
    this.activeCrateGuard = null;
    stopCrateSpinSound();
    this.clearVictoryConfetti();
    this.clearRollingCashTimers();
    this.logPopoverOpen = false;
    this.logUnreadCount = 0;
    this.updateLogPopoverVisibility();
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="side-column side-left">
        <div class="side-players-slot" id="hud-left-players"></div>
        <div class="log-dock hud-interactive">
          <button class="btn btn-outline log-toggle-btn" id="btn-toggle-log" type="button" title="Nhật ký Sài Gòn">
            <span class="log-toggle-icon">${fluentImg('scroll', 28)}</span>
            <span class="log-toggle-label">Nhật ký</span>
            <span class="log-unread-badge" id="hud-log-badge" hidden>0</span>
          </button>
        </div>
        <div class="log-panel log-popover hud-interactive" id="hud-log-popover" hidden>
          <div class="panel-heading">
            <span>${svgIcon('scroll', 15)} Nhật ký Sài Gòn</span>
            <button class="btn btn-sm btn-outline log-close-btn" id="btn-close-log" type="button" title="Đóng">${svgIcon('close', 14)}</button>
          </div>
          <div class="log-list" id="hud-log"></div>
        </div>
      </div>

      <div class="side-column side-right">
        <div class="side-players-slot" id="hud-right-players"></div>
        <div class="action-panel hud-interactive">
          <div class="panel-heading">
            <span id="hud-phase-label" class="panel-heading-phase"></span>
            <span id="hud-turn-actor" class="panel-heading-actor"></span>
          </div>
          <div class="action-status" id="hud-action-status"></div>
          <div class="action-buttons action-buttons-grid" id="hud-action-buttons"></div>
        </div>
      </div>

      <div id="hud-campaign-host"></div>
      <div id="hud-event-host"></div>
      <div id="hud-tutorial-host"></div>
      <div id="hud-achievement-popup-host"></div>
      <div id="hud-drawer-host"></div>
      <div id="hud-toast-host"></div>
      <div id="hud-floating-layer" class="floating-cash-layer"></div>
      <div id="hud-modal-host"></div>
    `;

    this.leftPlayersHost = this.root.querySelector('#hud-left-players')!;
    this.rightPlayersHost = this.root.querySelector('#hud-right-players')!;
    this.logList = this.root.querySelector('#hud-log')!;
    this.logPopoverHost = this.root.querySelector('#hud-log-popover')!;
    this.floatingLayer = this.root.querySelector('#hud-floating-layer')!;
    this.actionStatus = this.root.querySelector('#hud-action-status')!;
    this.actionButtons = this.root.querySelector('#hud-action-buttons')!;
    this.campaignHost = this.root.querySelector('#hud-campaign-host')!;
    this.eventHost = this.root.querySelector('#hud-event-host')!;
    this.tutorialHost = this.root.querySelector('#hud-tutorial-host')!;
    this.achievementPopupHost = this.root.querySelector('#hud-achievement-popup-host')!;
    this.modalHost = this.root.querySelector('#hud-modal-host')!;
    this.drawerHost = this.root.querySelector('#hud-drawer-host')!;
    this.toastHost = this.root.querySelector('#hud-toast-host')!;

    this.root.querySelector('#btn-toggle-log')?.addEventListener('click', () => {
      this.logPopoverOpen = !this.logPopoverOpen;
      if (this.logPopoverOpen) {
        this.logUnreadCount = 0;
      }
      this.updateLogPopoverVisibility();
    });
    this.root.querySelector('#btn-close-log')?.addEventListener('click', () => {
      this.logPopoverOpen = false;
      this.updateLogPopoverVisibility();
    });
  }

  private updateLogPopoverVisibility(): void {
    if (!this.logPopoverHost) return;
    this.logPopoverHost.hidden = !this.logPopoverOpen;
    const badge = this.root.querySelector<HTMLElement>('#hud-log-badge');
    if (badge) {
      if (this.logUnreadCount > 0 && !this.logPopoverOpen) {
        badge.textContent = this.logUnreadCount > 99 ? '99+' : String(this.logUnreadCount);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
    if (this.logPopoverOpen) {
      this.logList.scrollTop = this.logList.scrollHeight;
    }
  }

  showAchievementUnlockedPopup(achievementId: AchievementId): void {
    this.activeAchievementPopupId = achievementId;
    if (this.achievementPopupTimer !== null) {
      window.clearTimeout(this.achievementPopupTimer);
      this.achievementPopupTimer = null;
    }
    playAchievementSound();
    this.renderAchievementPopup();
    this.achievementPopupTimer = window.setTimeout(() => {
      this.activeAchievementPopupId = null;
      this.achievementPopupTimer = null;
      this.renderAchievementPopup();
    }, 5200);
  }

  openAchievementsModal(fromSetup: boolean): void {
    this.achievementsModalOpen = true;
    this.achievementsModalFromSetup = fromSetup;
    this.drawerHost.innerHTML = '';
    this.modalRenderSignature = 'achievements_modal';
    this.renderAchievementsModal();
  }

  private formatUnlockDateTime(iso: string): string {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} • ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch {
      return '';
    }
  }

  private getAchievementIconBg(id: AchievementId): string {
    const palette: Record<AchievementId, string> = {
      landlord_warm_hands: 'linear-gradient(135deg,#2563eb,#1d4ed8)',
      auction_king: 'linear-gradient(135deg,#d97706,#92400e)',
      smooth_merchant: 'linear-gradient(135deg,#059669,#065f46)',
      capital_juggler: 'linear-gradient(135deg,#7c3aed,#4c1d95)',
      skyscraper_tycoon: 'linear-gradient(135deg,#0284c7,#0c4a6e)',
      saigon_boss: 'linear-gradient(135deg,#ca8a04,#854d0e)',
      first_game: 'linear-gradient(135deg,#0ea5e9,#0369a1)',
      rookie_buyer: 'linear-gradient(135deg,#e11d48,#9f1239)',
      campaign_c1: 'linear-gradient(135deg,#16a34a,#14532d)',
      saigon_resident: 'linear-gradient(135deg,#92400e,#451a03)',
      auction_hunter: 'linear-gradient(135deg,#dc2626,#7f1d1d)',
      skill_master: 'linear-gradient(135deg,#eab308,#a16207)',
      tactic_master: 'linear-gradient(135deg,#9333ea,#581c87)',
      transit_baron: 'linear-gradient(135deg,#0891b2,#164e63)',
      real_estate_mogul: 'linear-gradient(135deg,#06b6d4,#0e7490)',
      beat_three_hard: 'linear-gradient(135deg,#ea580c,#7c2d12)',
      traffic_jam_king: 'linear-gradient(135deg,#f97316,#9a3412)',
      triple_doubles_curse: 'linear-gradient(135deg,#6366f1,#312e81)',
      bankrupt_first: 'linear-gradient(135deg,#64748b,#334155)',
      comeback_king: 'linear-gradient(135deg,#ec4899,#9d174d)',
    };
    return palette[id] ?? 'linear-gradient(135deg,#334155,#1e293b)';
  }

  private renderAchievementRowHtml(
    ach: (typeof ACHIEVEMENTS)[number],
    unlockedAt: string | null,
    progress: PlayerProgressState,
    completedChapterIds: readonly CampaignChapterId[],
  ): string {
    const unlocked = Boolean(unlockedAt);
    const prog = getAchievementProgress(ach, progress, completedChapterIds, this.lastMatchTracking);
    const pct = prog ? Math.min(100, Math.round((prog.current / prog.max) * 100)) : unlocked ? 100 : 0;
    const bg = unlocked ? this.getAchievementIconBg(ach.id) : 'linear-gradient(135deg,#2a3542,#1c242e)';
    return `
      <div class="steam-ach-row ${unlocked ? 'unlocked' : 'locked'}">
        <div class="steam-ach-icon ${unlocked ? 'unlocked' : 'locked'}" style="background:${bg};">
          <span>${iconForSymbol(ach.icon, 26)}</span>
        </div>
        <div class="steam-ach-info">
          <div class="steam-ach-name">${escapeHtml(ach.name)}${ach.hidden && unlocked ? ' <span class="steam-ach-tag">Ẩn</span>' : ''}</div>
          <div class="steam-ach-desc">${escapeHtml(ach.description)}</div>
          ${
            prog && !unlocked
              ? `<div class="steam-row-progress">
                   <div class="steam-row-progress-track"><span style="width:${pct}%"></span></div>
                   <span class="steam-row-progress-text">${prog.current}/${prog.max}</span>
                 </div>`
              : ''
          }
        </div>
        <div class="steam-ach-right">
          ${
            unlocked && unlockedAt
              ? `<div class="steam-ach-date-label">Mở khóa lúc</div><div class="steam-ach-date">${this.formatUnlockDateTime(unlockedAt)}</div>`
              : prog
                ? `<div class="steam-ach-date muted">${prog.current}/${prog.max}</div>`
                : `<div class="steam-ach-date muted">Chưa mở</div>`
          }
        </div>
      </div>
    `;
  }

  private buildAchievementsListInnerHtml(): string {
    const progress = this.callbacks.onGetPlayerProgress();
    const campaign = this.callbacks.onGetCampaignProgress();
    const query = this.achievementsSearch.trim().toLowerCase();

    const matchesQuery = (ach: (typeof ACHIEVEMENTS)[number]): boolean => {
      if (!query) return true;
      return (
        ach.name.toLowerCase().includes(query) ||
        ach.description.toLowerCase().includes(query)
      );
    };

    const unlockedItems = ACHIEVEMENTS.filter(
      (a) => Boolean(progress.unlockedAchievements[a.id]) && matchesQuery(a),
    ).sort((a, b) => {
      const ta = progress.unlockedAchievements[a.id] ?? '';
      const tb = progress.unlockedAchievements[b.id] ?? '';
      return tb.localeCompare(ta); // mới nhất lên trên
    });

    const lockedVisibleItems = ACHIEVEMENTS.filter(
      (a) => !progress.unlockedAchievements[a.id] && !a.hidden && matchesQuery(a),
    );
    const hiddenLockedCount = ACHIEVEMENTS.filter(
      (a) => !progress.unlockedAchievements[a.id] && a.hidden,
    ).length;

    const showUnlocked = this.achievementsFilter === 'all' || this.achievementsFilter === 'unlocked';
    const showLocked = this.achievementsFilter === 'all' || this.achievementsFilter === 'locked';

    let html = '';

    if (showUnlocked) {
      html += `<div class="steam-group-heading">ĐÃ MỞ KHÓA <span>(${unlockedItems.length})</span></div>`;
      if (unlockedItems.length === 0) {
        html += `<div class="steam-empty-line">${query ? 'Không có thành tích đã mở khớp từ khóa.' : 'Chưa mở khóa thành tích nào. Hãy bắt đầu một ván đấu!'}</div>`;
      } else {
        html += unlockedItems
          .map((ach) =>
            this.renderAchievementRowHtml(
              ach,
              progress.unlockedAchievements[ach.id] ?? null,
              progress,
              campaign.completedChapterIds,
            ),
          )
          .join('');
      }
    }

    if (showLocked) {
      html += `<div class="steam-group-heading">CHƯA MỞ KHÓA <span>(${lockedVisibleItems.length + (query ? 0 : hiddenLockedCount)})</span></div>`;
      if (lockedVisibleItems.length === 0 && (query || hiddenLockedCount === 0)) {
        html += `<div class="steam-empty-line">${query ? 'Không có thành tích chưa mở khớp từ khóa.' : 'Bạn đã mở toàn bộ thành tích hiển thị!'}</div>`;
      } else {
        html += lockedVisibleItems
          .map((ach) =>
            this.renderAchievementRowHtml(ach, null, progress, campaign.completedChapterIds),
          )
          .join('');
      }
      if (!query && hiddenLockedCount > 0) {
        html += `
          <div class="steam-hidden-summary">
            <div class="steam-ach-icon hidden-summary-icon"><span>?</span></div>
            <div class="steam-ach-info">
              <div class="steam-ach-name">Còn ${hiddenLockedCount} thành tích ẩn</div>
              <div class="steam-ach-desc">Chi tiết từng thành tích sẽ lộ ra sau khi bạn tự mở khóa trong lúc chơi.</div>
            </div>
          </div>
        `;
      }
    }

    return html;
  }

  private renderAchievementPopup(): void {
    const id = this.activeAchievementPopupId;
    if (!id) {
      this.achievementPopupHost.innerHTML = '';
      return;
    }
    const cfg = ACHIEVEMENT_MAP[id];
    if (!cfg) {
      this.achievementPopupHost.innerHTML = '';
      return;
    }
    const bg = this.getAchievementIconBg(id);
    this.achievementPopupHost.innerHTML = `
      <button class="achievement-popup hud-interactive" id="btn-ach-popup" type="button">
        <div class="achievement-popup-icon" style="background:${bg};"><span>${iconForSymbol(cfg.icon, 24)}</span></div>
        <div class="achievement-popup-body">
          <div class="achievement-popup-kicker">MỞ KHÓA THÀNH TÍCH</div>
          <div class="achievement-popup-title">${escapeHtml(cfg.name)}</div>
          <div class="achievement-popup-desc">${escapeHtml(cfg.description)}</div>
        </div>
      </button>
    `;
    this.achievementPopupHost.querySelector('#btn-ach-popup')?.addEventListener('click', () => {
      this.activeAchievementPopupId = null;
      if (this.achievementPopupTimer !== null) {
        window.clearTimeout(this.achievementPopupTimer);
        this.achievementPopupTimer = null;
      }
      this.renderAchievementPopup();
      this.openAchievementsModal(this.setupOpen);
    });
  }

  private renderTokenBasePreviewSvg(baseId: TokenBaseId, portraitSrc: string): string {
    const baseArt =
      baseId === 'motorbike'
        ? `<rect x="4" y="42" width="56" height="14" rx="7" fill="#0284C7" stroke="#2B2D42" stroke-width="2.5"/>
           <circle cx="16" cy="57" r="6" fill="#1E293B"/>
           <circle cx="48" cy="57" r="6" fill="#1E293B"/>
           <circle cx="52" cy="48" r="3" fill="#FEF08A"/>`
        : baseId === 'banh_mi'
          ? `<rect x="4" y="41" width="56" height="15" rx="6" fill="#FEF3C7" stroke="#2B2D42" stroke-width="2.5"/>
             <rect x="6" y="49" width="52" height="5" fill="#D97706"/>
             <circle cx="16" cy="57" r="5" fill="#1E293B"/>
             <circle cx="48" cy="57" r="5" fill="#1E293B"/>`
          : baseId === 'canoe'
            ? `<polygon points="2,44 62,44 55,58 9,58" fill="#0D9488" stroke="#2B2D42" stroke-width="2.5"/>
               <line x1="12" y1="51" x2="52" y2="51" stroke="#E0F2FE" stroke-width="2.5" stroke-linecap="round"/>`
            : baseId === 'gold_tower'
              ? `<rect x="6" y="43" width="52" height="13" rx="4" fill="#FACC15" stroke="#713F12" stroke-width="2.5"/>
                 <polygon points="8,43 13,30 20,43" fill="#FEF08A" stroke="#713F12" stroke-width="2"/>
                 <polygon points="56,43 51,30 44,43" fill="#FEF08A" stroke="#713F12" stroke-width="2"/>`
              : '';
    return `
      <svg viewBox="0 0 64 64" class="token-base-preview-svg" aria-hidden="true">
        <defs>
          <clipPath id="tb-clip-${baseId}">
            <circle cx="32" cy="27" r="21" />
          </clipPath>
        </defs>
        ${baseArt}
        <circle cx="32" cy="27" r="23" fill="#FFFFFF" stroke="#2B2D42" stroke-width="2.5"/>
        <image href="${portraitSrc}" x="11" y="6" width="42" height="42" clip-path="url(#tb-clip-${baseId})" preserveAspectRatio="xMidYMid slice"/>
      </svg>
    `;
  }

  private renderAchievementsModal(): void {
    const progress = this.callbacks.onGetPlayerProgress();
    const unlockedCount = Object.keys(progress.unlockedAchievements).length;
    const totalCount = ACHIEVEMENTS.length;
    const pct = Math.round((unlockedCount / totalCount) * 100);
    const muted = isSoundMuted();
    const samplePortrait = this.catalogPortraits[DEFAULT_CHARACTERS[0].id] ?? '';

    const tokenBasesHtml = TOKEN_BASES.map((base) => {
      const unlocked = progress.unlockedTokenBases.includes(base.id);
      const equipped = progress.selectedTokenBase === base.id;
      return `
        <button class="steam-token-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-token-base="${base.id}" type="button" ${unlocked ? '' : 'disabled'}>
          ${this.renderTokenBasePreviewSvg(base.id, samplePortrait)}
          <div class="steam-token-name">${escapeHtml(base.name)}</div>
          <div class="steam-token-meta">${equipped ? `${svgIcon('check', 15)} Đang dùng` : unlocked ? 'Bấm để chọn' : `${svgIcon('lock', 15)} ${escapeHtml(base.unlockLabel)}`}</div>
        </button>
      `;
    }).join('');

    const tabAchievementsHtml = `
      <div class="steam-toolbar">
        <div class="steam-filter-group">
          <button class="steam-filter-btn ${this.achievementsFilter === 'all' ? 'active' : ''}" data-ach-filter="all" type="button">Tất cả</button>
          <button class="steam-filter-btn ${this.achievementsFilter === 'unlocked' ? 'active' : ''}" data-ach-filter="unlocked" type="button">Đã mở</button>
          <button class="steam-filter-btn ${this.achievementsFilter === 'locked' ? 'active' : ''}" data-ach-filter="locked" type="button">Chưa mở</button>
        </div>
        <input class="steam-search-input" id="steam-ach-search" type="search" placeholder="Tìm thành tích..." value="${escapeHtml(this.achievementsSearch)}" />
      </div>
      <div class="steam-ach-scroll" id="steam-ach-list">
        ${this.buildAchievementsListInnerHtml()}
      </div>
    `;

    const tabCosmeticsHtml = `
      <div class="steam-cosmetics-scroll">
        <div class="steam-group-heading">THỐNG KÊ CƠ BẢN</div>
        <div class="steam-stats-grid">
          <div class="steam-stat-tile"><span>Ván đã chơi</span><strong>${progress.stats.gamesPlayed}</strong></div>
          <div class="steam-stat-tile"><span>Thắng / Thua</span><strong>${progress.stats.wins} / ${progress.stats.losses}</strong></div>
          <div class="steam-stat-tile"><span>Phá sản</span><strong>${progress.stats.bankruptcies}</strong></div>
          <div class="steam-stat-tile"><span>Đấu giá thắng</span><strong>${progress.stats.totalAuctionWins}</strong></div>
          <div class="steam-stat-tile"><span>Kỹ năng đã dùng</span><strong>${progress.stats.totalActiveSkillsUsed}</strong></div>
          <div class="steam-stat-tile"><span>Tài sản cao nhất</span><strong>${progress.stats.bestNetWorth > 0 ? formatMoney(progress.stats.bestNetWorth) : '—'}</strong></div>
        </div>

        <div class="steam-group-heading" style="margin-top:16px;">ĐẾ QUÂN CỜ MỞ KHÓA THEO CHIẾN DỊCH <span>(luôn thấy rõ mặt nhân vật)</span></div>
        <div class="steam-token-grid">${tokenBasesHtml}</div>

        <div class="steam-group-heading" style="margin-top:16px;">HƯỚNG DẪN NGƯỜI MỚI</div>
        <div class="steam-pref-row">
          <div>
            <div class="steam-ach-name">Thẻ hướng dẫn trong ván đấu</div>
            <div class="steam-ach-desc">Hiển thị 5 thẻ mẹo ngắn khi gặp tình huống mới lần đầu.</div>
          </div>
          <button class="steam-btn" id="btn-toggle-tutorial" type="button">${progress.tutorialDisabled ? `${svgIcon('bulb', 15)} Bật lại hướng dẫn` : `${svgIcon('eye_off', 15)} Tắt hướng dẫn`}</button>
        </div>
      </div>
    `;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="steam-ach-window">
          <div class="steam-ach-header">
            <div class="steam-ach-header-left">
              <div class="steam-ach-game-kicker">TRÙM PHỐ SÀI GÒN</div>
              <h2 class="steam-ach-title">Thành tích của bạn</h2>
              <div class="steam-ach-summary-row">
                <span class="steam-ach-counter"><strong>${unlockedCount}/${totalCount}</strong> đã mở (${pct}%)</span>
                <div class="steam-global-progress"><span style="width:${pct}%"></span></div>
              </div>
              <div class="steam-ach-note">Chỉ tính ván có đúng 1 người chơi đấu AI • Không tính file nhập ngoài</div>
            </div>
            <div class="steam-ach-header-actions">
              <button class="steam-btn" id="btn-ach-mute" type="button" title="Bật/tắt âm thanh">${muted ? `${svgIcon('sound_off', 15)} Đã tắt tiếng` : `${svgIcon('sound_on', 15)} Âm thanh`}</button>
              <button class="steam-btn steam-btn-close" id="btn-close-achievements" type="button">Đóng</button>
            </div>
          </div>

          <div class="steam-tabs">
            <button class="steam-tab ${this.achievementsActiveTab === 'achievements' ? 'active' : ''}" data-ach-tab="achievements" type="button">${svgIcon('trophy', 15)} Thành tích (${unlockedCount}/${totalCount})</button>
            <button class="steam-tab ${this.achievementsActiveTab === 'cosmetics' ? 'active' : ''}" data-ach-tab="cosmetics" type="button">${svgIcon('pawn', 15)} Đế quân cờ &amp; Thống kê</button>
          </div>

          <div class="steam-ach-body">
            ${this.achievementsActiveTab === 'achievements' ? tabAchievementsHtml : tabCosmeticsHtml}
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-ach-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.achTab as 'achievements' | 'cosmetics';
        if (nextTab === this.achievementsActiveTab) return;
        this.achievementsActiveTab = nextTab;
        this.renderAchievementsModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-ach-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.dataset.achFilter as 'all' | 'unlocked' | 'locked';
        if (nextFilter === this.achievementsFilter) return;
        this.achievementsFilter = nextFilter;
        this.renderAchievementsModal();
      });
    });

    const searchInput = this.modalHost.querySelector<HTMLInputElement>('#steam-ach-search');
    searchInput?.addEventListener('input', () => {
      this.achievementsSearch = searchInput.value;
      const listHost = this.modalHost.querySelector<HTMLElement>('#steam-ach-list');
      if (listHost) {
        listHost.innerHTML = this.buildAchievementsListInnerHtml();
      }
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-token-base]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const baseId = btn.dataset.tokenBase as TokenBaseId;
        this.callbacks.onSelectTokenBase(baseId);
        this.renderAchievementsModal();
      });
    });

    this.modalHost.querySelector('#btn-toggle-tutorial')?.addEventListener('click', () => {
      const current = this.callbacks.onGetPlayerProgress();
      this.callbacks.onSetTutorialDisabled(!current.tutorialDisabled);
      this.renderAchievementsModal();
    });

    this.modalHost.querySelector('#btn-ach-mute')?.addEventListener('click', () => {
      setSoundMuted(!isSoundMuted());
      this.renderAchievementsModal();
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderSideColumns(ctx.state, ctx.decisionPlayerId, this.lastPlayerConfigs, this.lastSpeechMap);
      }
    });

    this.modalHost.querySelector('#btn-close-achievements')?.addEventListener('click', () => {
      this.achievementsModalOpen = false;
      this.modalRenderSignature = '';
      if (this.achievementsModalFromSetup && this.setupOpen) {
        this.achievementsModalFromSetup = false;
        this.renderSetupModalContents();
        return;
      }
      this.achievementsModalFromSetup = false;
      this.modalHost.innerHTML = '';
      this.onSaveModalClosed?.();
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderPhaseModals(ctx.state, ctx.decisionPlayerId, ctx.busy, ctx.isAiTurn);
      }
    });
  }

  private renderTutorialTip(tipId: TutorialTipId | null): void {
    if (!tipId || this.setupOpen || this.pendingIntroPayload !== null || this.achievementsModalOpen || this.saveModalOpen) {
      this.tutorialHost.innerHTML = '';
      return;
    }
    const cfg = TUTORIAL_TIP_MAP[tipId];
    if (!cfg) {
      this.tutorialHost.innerHTML = '';
      return;
    }
    this.tutorialHost.innerHTML = `
      <div class="tutorial-tip-card hud-interactive">
        <div class="tutorial-tip-head">
          <span>${iconForSymbol(cfg.icon, 16)} <strong>${escapeHtml(cfg.title)}</strong></span>
          <span class="tutorial-tip-badge">Hướng dẫn</span>
        </div>
        <div class="tutorial-tip-body">${escapeHtml(cfg.body)}</div>
        <div class="tutorial-tip-actions">
          <button class="btn btn-sm btn-outline" id="btn-tip-disable" type="button">Tắt hướng dẫn</button>
          <button class="btn btn-sm btn-primary" id="btn-tip-ok" type="button">Đã hiểu</button>
        </div>
      </div>
    `;
    this.tutorialHost.querySelector('#btn-tip-ok')?.addEventListener('click', () => {
      this.callbacks.onDismissTutorialTip(tipId);
      this.renderTutorialTip(null);
    });
    this.tutorialHost.querySelector('#btn-tip-disable')?.addEventListener('click', () => {
      this.callbacks.onSetTutorialDisabled(true);
      this.renderTutorialTip(null);
    });
  }

  setNewlyUnlockedChapterId(chapterId: CampaignChapterId | null): void {
    this.lastNewlyUnlockedChapterId = chapterId;
  }

  private getSpeakerPortraitByName(speakerName: string): { src: string; color: string; accent: string } {
    const matched =
      DEFAULT_CHARACTERS.find(
        (c) =>
          speakerName.toLowerCase().includes(c.defaultName.toLowerCase()) ||
          c.defaultName.toLowerCase().includes(speakerName.toLowerCase()),
      ) ?? DEFAULT_CHARACTERS[0];
    return {
      src: this.catalogPortraits[matched.id] ?? '',
      color: matched.color,
      accent: matched.accentColor,
    };
  }

  private renderIntroDialogueModal(): void {
    const chapterId = this.pendingIntroChapterId;
    const payload = this.pendingIntroPayload;
    if (!chapterId || !payload) return;
    const cfg = CAMPAIGN_CHAPTERS[chapterId];
    const lines = cfg.introDialogue;
    const idx = Math.max(0, Math.min(lines.length - 1, this.pendingIntroLineIndex));
    const currentLine: CampaignDialogueLine = lines[idx] ?? {
      speaker: 'Minh Sài Gòn',
      text: cfg.storySummary,
    };
    const isLast = idx >= lines.length - 1;
    const portrait = this.getSpeakerPortraitByName(currentLine.speaker);

    this.drawerHost.innerHTML = '';
    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card wide campaign-dialogue-card">
          <div class="campaign-dialogue-head">
            <div>
              <span class="campaign-chip-badge">CHIẾN DỊCH • CHƯƠNG ${cfg.chapterNumber}</span>
              <h2 class="modal-title" style="text-align:left;margin:4px 0 0;">${escapeHtml(cfg.title)}</h2>
            </div>
            <span class="campaign-dialogue-step">Thoại ${idx + 1}/${lines.length}</span>
          </div>

          <div class="campaign-dialogue-rule">
            <strong>Luật riêng (${escapeHtml(cfg.specialRuleName)}):</strong> ${escapeHtml(cfg.specialRuleDescription)}
          </div>

          <div class="campaign-dialogue-box">
            <img class="campaign-dialogue-avatar" src="${portrait.src}" alt="${escapeHtml(currentLine.speaker)}" style="border-color:${portrait.color};background:${portrait.accent};" />
            <div class="campaign-dialogue-body">
              <div class="campaign-dialogue-speaker" style="color:${portrait.color};">${escapeHtml(currentLine.speaker)}</div>
              <div class="campaign-dialogue-text">“${escapeHtml(currentLine.text)}”</div>
            </div>
          </div>

          <div class="campaign-dialogue-goal">
            ${svgIcon('target', 15)} <strong>Mục tiêu:</strong> ${escapeHtml(cfg.winConditionSummary)}
            <span class="campaign-goal-meta">(${formatMoney(cfg.targetNetWorth)} • Tối đa ${cfg.maxRounds} vòng)</span>
          </div>

          <div class="modal-actions">
            <button class="btn btn-outline" id="btn-intro-back" type="button">← Chọn lại chương</button>
            <button class="btn" id="btn-intro-skip" type="button">Bỏ qua &amp; vào ván</button>
            ${
              isLast
                ? `<button class="btn btn-success btn-lg" id="btn-intro-start" type="button">${svgIcon('play', 15)} Bắt đầu ván đấu!</button>`
                : '<button class="btn btn-primary btn-lg" id="btn-intro-next" type="button">Tiếp theo →</button>'
            }
          </div>
        </div>
      </div>
    `;

    const launchMatch = () => {
      const startPayload = this.pendingIntroPayload;
      this.pendingIntroPayload = null;
      this.pendingIntroChapterId = null;
      this.pendingIntroLineIndex = 0;
      this.lastNewlyUnlockedChapterId = null;
      this.modalRenderSignature = '';
      this.modalHost.innerHTML = '';
      this.lastLogLength = 0;
      this.logUnreadCount = 0;
      this.logPopoverOpen = false;
      this.updateLogPopoverVisibility();
      if (startPayload) {
        this.callbacks.onStartGame(startPayload);
      }
    };

    this.modalHost.querySelector('#btn-intro-back')?.addEventListener('click', () => {
      this.pendingIntroPayload = null;
      this.pendingIntroChapterId = null;
      this.pendingIntroLineIndex = 0;
      this.showSetupModal(this.setupCanCancel);
    });
    this.modalHost.querySelector('#btn-intro-skip')?.addEventListener('click', launchMatch);
    this.modalHost.querySelector('#btn-intro-start')?.addEventListener('click', launchMatch);
    this.modalHost.querySelector('#btn-intro-next')?.addEventListener('click', () => {
      this.pendingIntroLineIndex += 1;
      this.renderIntroDialogueModal();
    });
  }

  private buildCampaignStartPayload(chapterId: CampaignChapterId): StartGamePayload {
    const cfg = CAMPAIGN_CHAPTERS[chapterId];
    const chosenChar = getCharacterConfigById(this.setupCampaignCharId);
    const humanName = this.setupCampaignPlayerName.trim() || chosenChar.defaultName;

    const usedIds = new Set<CharacterId>([chosenChar.id as CharacterId]);
    const pickAvailableCharId = (preferred: CharacterId): CharacterId => {
      if (!usedIds.has(preferred)) {
        usedIds.add(preferred);
        return preferred;
      }
      const fallback = DEFAULT_CHARACTERS.find((c) => !usedIds.has(c.id as CharacterId));
      const picked = (fallback?.id ?? preferred) as CharacterId;
      usedIds.add(picked);
      return picked;
    };

    const names: string[] = [humanName];
    const slots: SavedSeatConfig[] = [
      {
        characterId: chosenChar.id as CharacterId,
        isAi: false,
        personality: characterIdToAiPersonality(chosenChar.id as CharacterId),
        difficulty: 'normal',
      },
    ];

    for (const opp of cfg.opponents) {
      const oppCharId = pickAvailableCharId(opp.skillId as CharacterId);
      const oppChar = getCharacterConfigById(oppCharId);
      names.push(oppChar.defaultName);
      slots.push({
        characterId: oppCharId,
        isAi: true,
        personality: opp.personality,
        difficulty: opp.difficulty,
      });
    }

    return {
      names,
      seed: this.setupSeed,
      slots,
      skillsEnabled: cfg.rules.skillsEnabled,
      eventsEnabled: cfg.rules.eventsEnabled,
      tacticsEnabled: cfg.rules.tacticsEnabled,
      campaignChapterId: cfg.id,
    };
  }

  showSetupModal(canCancelToMatch = false): void {
    this.setupOpen = true;
    this.setupCanCancel = canCancelToMatch;
    this.pendingIntroPayload = null;
    this.pendingIntroChapterId = null;
    this.pendingIntroLineIndex = 0;
    this.saveModalOpen = false;
    this.saveModalFromSetup = false;
    this.assetModalOpen = false;
    this.tradeModalOpen = false;
    this.tradeDraft = null;
    this.bankruptcyConfirmOpen = false;
    this.drawerHost.innerHTML = '';
    this.modalRenderSignature = 'setup';
    this.setupSeed = Math.floor(100000 + Math.random() * 899999);
    const progress = this.callbacks.onGetCampaignProgress();
    if (!progress.unlockedChapterIds.includes(this.setupSelectedChapterId)) {
      this.setupSelectedChapterId =
        progress.unlockedChapterIds[progress.unlockedChapterIds.length - 1] ?? 'c1_suburbs';
    }
    this.renderSetupModalContents();
  }

  private captureSetupFormDraft(): void {
    this.setupSeats = this.setupSeats.map((seat, idx) => {
      const nameInput = this.modalHost.querySelector<HTMLInputElement>(`#player-name-${idx}`);
      const typeSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-type-${idx}`);
      const diffSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-diff-${idx}`);
      return {
        characterId: seat.characterId,
        name: nameInput ? nameInput.value : seat.name,
        isAi: typeSel ? typeSel.value === 'ai' : seat.isAi,
        difficulty: (diffSel?.value as AiDifficulty) ?? seat.difficulty,
      };
    });
    const campCharSel = this.modalHost.querySelector<HTMLSelectElement>('#campaign-player-char');
    const campNameInput = this.modalHost.querySelector<HTMLInputElement>('#campaign-player-name');
    if (campCharSel) {
      this.setupCampaignCharId = campCharSel.value as CharacterId;
    }
    if (campNameInput) {
      this.setupCampaignPlayerName = campNameInput.value;
    }
    const skillsToggle = this.modalHost.querySelector<HTMLInputElement>('#setup-skills-toggle');
    const eventsToggle = this.modalHost.querySelector<HTMLInputElement>('#setup-events-toggle');
    const tacticsToggle = this.modalHost.querySelector<HTMLInputElement>('#setup-tactics-toggle');
    const seedInput = this.modalHost.querySelector<HTMLInputElement>('#setup-seed-input');
    const advDetails = this.modalHost.querySelector<HTMLDetailsElement>('#setup-advanced-details');
    if (skillsToggle) this.setupSkillsEnabled = skillsToggle.checked;
    if (eventsToggle) this.setupEventsEnabled = eventsToggle.checked;
    if (tacticsToggle) this.setupTacticsEnabled = tacticsToggle.checked;
    if (seedInput) {
      const parsed = Number(seedInput.value);
      if (Number.isFinite(parsed)) {
        this.setupSeed = Math.floor(Math.abs(parsed));
      }
    }
    if (advDetails) this.setupAdvancedOpen = advDetails.open;
  }

  private renderSetupModalContents(): void {
    const slots = this.callbacks.onListSaveSlots();
    const autoSlot = slots.find((s) => s.slotId === 'auto');
    const progress = this.callbacks.onGetCampaignProgress();
    const unlockedSet = new Set(progress.unlockedChapterIds);
    const completedSet = new Set(progress.completedChapterIds);

    let resumeBannerHtml = '';
    if (autoSlot?.status === 'ready' && autoSlot.save) {
      const sum = autoSlot.save.summary;
      const ch = getCharacterConfigById(sum.humanCharacterId);
      const nameLabel =
        sum.humanName === ch.defaultName
          ? `<strong>${escapeHtml(sum.humanName)}</strong>`
          : `<strong>${escapeHtml(sum.humanName)}</strong> (${escapeHtml(ch.defaultName)})`;
      const modeBadge = sum.campaignChapterId
        ? `<span class="save-badge badge-campaign">CHIẾN DỊCH • C${CAMPAIGN_CHAPTERS[sum.campaignChapterId].chapterNumber}</span> `
        : '';
      resumeBannerHtml = `
        <div class="setup-resume-bar">
          <div class="setup-resume-info">
            <img src="${this.catalogPortraits[ch.id] ?? ''}" alt="${escapeHtml(ch.defaultName)}" style="border-color:${ch.color};background:${ch.accentColor};" />
            <div>
              <div class="setup-resume-title">${modeBadge}Đang có ván tự động lưu • Vòng ${sum.round}, Lượt ${sum.turn}</div>
              <div class="setup-resume-sub">${nameLabel} • Tiền mặt: ${formatMoney(sum.humanCash)} • Tài sản: ${formatMoney(sum.humanNetWorth)}</div>
            </div>
          </div>
          <button class="btn btn-primary" id="btn-resume-autosave" type="button">${svgIcon('play', 15)} Tiếp tục chơi</button>
        </div>
      `;
    }

    const modeTabsHtml = `
      <div class="setup-mode-tabs" role="tablist">
        <button class="setup-mode-tab ${this.setupMode === 'free' ? 'active' : ''}" id="tab-mode-free" type="button" role="tab">
          ${svgIcon('dice', 15)} Chơi tự do
        </button>
        <button class="setup-mode-tab ${this.setupMode === 'campaign' ? 'active' : ''}" id="tab-mode-campaign" type="button" role="tab">
          ${svgIcon('trophy', 15)} Chiến dịch (${progress.completedChapterIds.length}/${CAMPAIGN_CHAPTER_IDS.length} hoàn thành)
        </button>
      </div>
    `;

    let bodyHtml = '';
    let startButtonText = 'BẮT ĐẦU CHƠI';

    if (this.setupMode === 'campaign') {
      if (!unlockedSet.has(this.setupSelectedChapterId)) {
        this.setupSelectedChapterId = progress.unlockedChapterIds[0] ?? 'c1_suburbs';
      }
      const selectedCfg = CAMPAIGN_CHAPTERS[this.setupSelectedChapterId];
      const estMinutes = Math.max(
        1,
        Math.round(selectedCfg.maxRounds * CAMPAIGN_ESTIMATION.minutesPerRoundAt1x),
      );
      startButtonText = `${svgIcon('play', 15)} BẮT ĐẦU CHƯƠNG ${selectedCfg.chapterNumber}`;

      const chapterCardsHtml = CAMPAIGN_CHAPTER_IDS.map((cid) => {
        const cfg = CAMPAIGN_CHAPTERS[cid];
        const unlocked = unlockedSet.has(cid);
        const completed = completedSet.has(cid);
        const active = cid === this.setupSelectedChapterId;
        const statusBadge = completed
          ? `<span class="camp-status status-done">${svgIcon('check_circle', 15)} Đã thắng</span>`
          : unlocked
            ? `<span class="camp-status status-open">${svgIcon('unlock', 15)} Đã mở</span>`
            : `<span class="camp-status status-lock">${svgIcon('lock', 15)} Khóa</span>`;
        return `
          <button
            class="camp-chapter-card ${active ? 'selected' : ''} ${!unlocked ? 'locked' : ''}"
            data-chapter-id="${cid}"
            type="button"
            ${!unlocked ? 'disabled' : ''}
          >
            <div class="camp-card-top">
              <span class="camp-num">Chương ${cfg.chapterNumber}</span>
              ${statusBadge}
            </div>
            <div class="camp-card-name">${escapeHtml(cfg.name)}</div>
            <div class="camp-card-meta">${formatMoney(cfg.targetNetWorth)} • ${cfg.maxRounds} vòng</div>
          </button>
        `;
      }).join('');

      const diffLabel = (d: AiDifficulty) =>
        d === 'hard' ? 'Khó' : d === 'normal' ? 'Thường' : 'Dễ';
      const opponentsHtml = selectedCfg.opponents
        .map((opp) => {
          const oppCh = getCharacterConfigById(opp.skillId);
          return `<span class="camp-opp-pill" style="border-color:${oppCh.color};"><strong>${escapeHtml(oppCh.defaultName)}</strong> (${diffLabel(opp.difficulty)})</span>`;
        })
        .join('');

      const campPlayerChar = getCharacterConfigById(this.setupCampaignCharId);
      const campCharOptionsHtml = DEFAULT_CHARACTERS.map(
        (opt) =>
          `<option value="${opt.id}" ${opt.id === this.setupCampaignCharId ? 'selected' : ''}>${escapeHtml(opt.defaultName)} — ${escapeHtml(opt.roleTitle)}</option>`,
      ).join('');

      bodyHtml = `
        <div class="camp-chapter-grid">${chapterCardsHtml}</div>

        <div class="camp-detail-panel">
          <div class="camp-detail-head">
            <div>
              <h3 class="camp-detail-title">${escapeHtml(selectedCfg.title)}</h3>
              <p class="camp-detail-story">${escapeHtml(selectedCfg.storySummary)}</p>
            </div>
            <div class="camp-detail-stats">
              <span class="camp-stat-pill">${svgIcon('money_bag', 15)} Mục tiêu: ${formatMoney(selectedCfg.targetNetWorth)}</span>
              <span class="camp-stat-pill">${svgIcon('hourglass', 15)} Giới hạn: ${selectedCfg.maxRounds} vòng (~${estMinutes} phút 1×)</span>
            </div>
          </div>

          <div class="camp-info-grid">
            <div class="camp-info-box">
              <div class="camp-info-label">${svgIcon('scroll', 15)} Luật riêng: ${escapeHtml(selectedCfg.specialRuleName)}</div>
              <div class="camp-info-desc">${escapeHtml(selectedCfg.specialRuleDescription)}</div>
            </div>
            <div class="camp-info-box">
              <div class="camp-info-label">${svgIcon('target', 15)} Điều kiện thắng</div>
              <div class="camp-info-desc">${escapeHtml(selectedCfg.winConditionSummary)}</div>
            </div>
          </div>

          <div class="camp-opponents-row">
            <span class="camp-opp-label">Đối thủ (${selectedCfg.opponents.length} AI):</span>
            ${opponentsHtml}
          </div>

          <div class="camp-player-row">
            <img src="${this.catalogPortraits[campPlayerChar.id] ?? ''}" alt="${escapeHtml(campPlayerChar.defaultName)}" style="border-color:${campPlayerChar.color};background:${campPlayerChar.accentColor};" />
            <div class="camp-player-fields">
              <label for="campaign-player-char">Nhân vật của bạn:</label>
              <select class="setup-char-select" id="campaign-player-char">${campCharOptionsHtml}</select>
            </div>
            <div class="camp-player-fields">
              <label for="campaign-player-name">Tên hiển thị:</label>
              <input class="text-input" id="campaign-player-name" type="text" maxlength="22" value="${escapeHtml(this.setupCampaignPlayerName)}" />
            </div>
          </div>
        </div>
      `;
    } else {
      const cardsHtml = this.setupSeats
        .map((seat, idx) => {
          const ch = getCharacterConfigById(seat.characterId);
          const sk = CHARACTER_SKILLS[seat.characterId];
          const charOptionsHtml = DEFAULT_CHARACTERS.map(
            (opt) =>
              `<option value="${opt.id}" ${opt.id === seat.characterId ? 'selected' : ''}>${escapeHtml(opt.defaultName)} — ${escapeHtml(opt.roleTitle)}</option>`,
          ).join('');

          return `
            <div class="setup-player" style="border-color:${seat.isAi ? '#cbd5e1' : ch.color};">
              <img src="${this.catalogPortraits[ch.id] ?? ''}" alt="${escapeHtml(ch.defaultName)}" style="border-color:${ch.color};background:${ch.accentColor};" />
              <div class="setup-input-group">
                <div class="setup-seat-head">
                  <label for="player-char-${idx}">Ghế ${idx + 1}${idx === 0 ? ' (Đi đầu)' : ''}</label>
                  <span class="setup-owner-tag" style="background:${ch.color};">${escapeHtml(ch.ownerMark)}</span>
                </div>
                <select class="setup-char-select" id="player-char-${idx}" aria-label="Nhân vật ghế ${idx + 1}">
                  ${charOptionsHtml}
                </select>
                <div class="setup-ai-controls">
                  <input
                    class="text-input setup-name-compact"
                    id="player-name-${idx}"
                    type="text"
                    maxlength="22"
                    placeholder="Tên hiển thị"
                    value="${escapeHtml(seat.name)}"
                  />
                  <select class="setup-ai-select" id="player-type-${idx}">
                    <option value="human" ${!seat.isAi ? 'selected' : ''}>Người chơi</option>
                    <option value="ai" ${seat.isAi ? 'selected' : ''}>AI</option>
                  </select>
                  <select class="setup-ai-select" id="player-diff-${idx}" ${!seat.isAi ? 'disabled' : ''}>
                    <option value="easy" ${seat.difficulty === 'easy' ? 'selected' : ''}>Dễ</option>
                    <option value="normal" ${seat.difficulty === 'normal' ? 'selected' : ''}>Thường</option>
                    <option value="hard" ${seat.difficulty === 'hard' ? 'selected' : ''}>Khó</option>
                  </select>
                </div>
                ${sk ? `<div class="setup-skill-hint"><strong>${escapeHtml(sk.passiveName)}:</strong> ${escapeHtml(sk.passiveDescription)}<br/><strong>${escapeHtml(sk.activeName)}:</strong> ${escapeHtml(sk.activeDescription)}</div>` : ''}
              </div>
            </div>
          `;
        })
        .join('');

      bodyHtml = `
        <div class="setup-grid">
          ${cardsHtml}
        </div>

        <div class="setup-row setup-toggles-row">
          <label class="setup-toggle-label" for="setup-skills-toggle">
            <input id="setup-skills-toggle" type="checkbox" ${this.setupSkillsEnabled ? 'checked' : ''} />
            <span>${svgIcon('bolt', 15)} Kỹ năng nhân vật</span>
          </label>
          <label class="setup-toggle-label" for="setup-events-toggle">
            <input id="setup-events-toggle" type="checkbox" ${this.setupEventsEnabled ? 'checked' : ''} />
            <span>${svgIcon('building', 15)} Sự kiện thành phố</span>
          </label>
          <label class="setup-toggle-label" for="setup-tactics-toggle">
            <input id="setup-tactics-toggle" type="checkbox" ${this.setupTacticsEnabled ? 'checked' : ''} />
            <span>${svgIcon('card', 15)} Thẻ mưu kế</span>
          </label>
        </div>
      `;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl setup-modal-card">
          <div class="setup-modal-head">
            <div>
              <h1 class="modal-title" style="text-align:left;margin:0;">${svgIcon('building', 15)} Trùm Phố Sài Gòn</h1>
              <p class="modal-subtitle" style="text-align:left;margin:2px 0 0;">${this.setupMode === 'campaign' ? 'Chinh phục 4 chương chiến dịch với luật riêng & hội thoại' : 'Chọn nhân vật tự do cho từng ghế • 1 người chơi đấu 3 AI (hoặc tùy chỉnh)'}</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button class="btn btn-outline btn-sm" id="btn-setup-open-achievements" type="button">${svgIcon('trophy', 15)} Thành tích &amp; Quân cờ</button>
              <button class="btn btn-outline btn-sm" id="btn-setup-open-saves" type="button">${svgIcon('save', 15)} Lưu / Tải &amp; Nhập file</button>
            </div>
          </div>

          ${modeTabsHtml}
          ${resumeBannerHtml}
          ${bodyHtml}

          <details class="setup-advanced" id="setup-advanced-details" ${this.setupAdvancedOpen ? 'open' : ''}>
            <summary>${svgIcon('settings', 15)} Tùy chọn nâng cao (Mã ván đấu)</summary>
            <div class="setup-advanced-body">
              <span>Mã ván đấu:</span>
              <div style="display:flex; gap:8px; align-items:center;">
                <input class="text-input" id="setup-seed-input" type="number" value="${this.setupSeed}" style="width:160px;" />
                <button class="btn btn-sm" id="btn-random-seed" type="button">Đổi mã</button>
              </div>
            </div>
          </details>

          <div class="modal-actions">
            ${this.setupCanCancel ? '<button class="btn btn-outline" id="btn-cancel-setup" type="button">← Quay lại ván đang chơi</button>' : ''}
            <button class="btn btn-success btn-lg" id="btn-start-game" type="button">${startButtonText}</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('#tab-mode-free')?.addEventListener('click', () => {
      if (this.setupMode === 'free') return;
      this.captureSetupFormDraft();
      this.setupMode = 'free';
      this.renderSetupModalContents();
    });
    this.modalHost.querySelector('#tab-mode-campaign')?.addEventListener('click', () => {
      if (this.setupMode === 'campaign') return;
      this.captureSetupFormDraft();
      this.setupMode = 'campaign';
      this.renderSetupModalContents();
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-chapter-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.chapterId as CampaignChapterId;
        if (!unlockedSet.has(cid)) return;
        this.captureSetupFormDraft();
        this.setupSelectedChapterId = cid;
        this.renderSetupModalContents();
      });
    });

    const campCharSel = this.modalHost.querySelector<HTMLSelectElement>('#campaign-player-char');
    campCharSel?.addEventListener('change', () => {
      const oldDefault = getCharacterConfigById(this.setupCampaignCharId).defaultName;
      this.captureSetupFormDraft();
      const nextDefault = getCharacterConfigById(this.setupCampaignCharId).defaultName;
      if (!this.setupCampaignPlayerName.trim() || this.setupCampaignPlayerName.trim() === oldDefault) {
        this.setupCampaignPlayerName = nextDefault;
      }
      this.renderSetupModalContents();
    });

    this.setupSeats.forEach((_, idx) => {
      const charSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-char-${idx}`);
      const typeSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-type-${idx}`);
      const diffSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-diff-${idx}`);

      charSel?.addEventListener('change', () => {
        this.captureSetupFormDraft();
        const nextCharId = charSel.value as CharacterId;
        this.setupSeats = swapSeatCharacter(this.setupSeats, idx, nextCharId);
        this.renderSetupModalContents();
      });

      typeSel?.addEventListener('change', () => {
        if (diffSel) diffSel.disabled = typeSel.value !== 'ai';
        this.captureSetupFormDraft();
      });
    });

    const seedInput = this.modalHost.querySelector<HTMLInputElement>('#setup-seed-input')!;
    this.modalHost.querySelector('#btn-random-seed')?.addEventListener('click', () => {
      this.setupSeed = Math.floor(100000 + Math.random() * 899999);
      seedInput.value = String(this.setupSeed);
    });

    this.modalHost.querySelector('#btn-resume-autosave')?.addEventListener('click', () => {
      const loaded = this.callbacks.onLoadFromSlot('auto');
      if (!loaded.ok) {
        this.openSaveModal(true, { kind: 'error', message: loaded.error });
      }
    });

    this.modalHost.querySelector('#btn-setup-open-achievements')?.addEventListener('click', () => {
      this.captureSetupFormDraft();
      this.openAchievementsModal(true);
    });

    this.modalHost.querySelector('#btn-setup-open-saves')?.addEventListener('click', () => {
      this.captureSetupFormDraft();
      this.openSaveModal(true);
    });

    this.modalHost.querySelector('#btn-cancel-setup')?.addEventListener('click', () => {
      this.callbacks.onResumeSetupCancel();
    });

    this.modalHost.querySelector('#btn-start-game')?.addEventListener('click', () => {
      this.captureSetupFormDraft();
      if (this.setupMode === 'campaign') {
        const cid = this.setupSelectedChapterId;
        const payload = this.buildCampaignStartPayload(cid);
        this.setupOpen = false;
        this.pendingIntroPayload = payload;
        this.pendingIntroChapterId = cid;
        this.pendingIntroLineIndex = 0;
        this.modalRenderSignature = `campaign_intro:${cid}`;
        this.renderIntroDialogueModal();
        return;
      }

      const names = this.setupSeats.map((seat) => {
        const trimmed = seat.name.trim();
        return trimmed || getCharacterConfigById(seat.characterId).defaultName;
      });
      const slots: SavedSeatConfig[] = this.setupSeats.map((seat) => ({
        characterId: seat.characterId,
        isAi: seat.isAi,
        personality: characterIdToAiPersonality(seat.characterId),
        difficulty: seat.difficulty,
      }));
      const seed = this.setupSeed;
      const skillsEnabled = this.setupSkillsEnabled;
      const eventsEnabled = this.setupEventsEnabled;
      const tacticsEnabled = this.setupTacticsEnabled;
      this.setupOpen = false;
      this.modalRenderSignature = '';
      this.modalHost.innerHTML = '';
      this.lastLogLength = 0;
      this.logUnreadCount = 0;
      this.lastCashByPlayer = null;
      this.lastTurnForFloatingCash = -1;
      this.updateLogPopoverVisibility();
      this.callbacks.onStartGame({ names, seed, slots, skillsEnabled, eventsEnabled, tacticsEnabled });
    });
  }

  render(
    state: GameState,
    options: {
      busy: boolean;
      errorMessage: string | null;
      selectedTileIndex: number | null;
      activeCardToastId: string | null;
      playerConfigs?: AiSlotConfig[];
      aiSpeech?: Record<number, AiSpeechState | undefined>;
      speedMultiplier?: 1 | 2 | 4;
      skipAnimations?: boolean;
      onSaveModalClosed?: () => void;
      reopenTradeWithFeedback?: { offer: TradeOffer; feedback: TradeFeedbackState | null } | null;
      matchTracking?: MatchTrackingState | null;
      tutorialTipId?: TutorialTipId | null;
    },
  ): void {
    const decisionPlayerId = getDecisionPlayerId(state);
    const configs = options.playerConfigs ?? [];
    const speechMap = options.aiSpeech ?? {};
    this.lastPlayerConfigs = configs;
    this.lastSpeechMap = speechMap;
    this.lastSpeedMultiplier = options.speedMultiplier ?? 1;
    this.lastSkipAnimations = Boolean(options.skipAnimations);
    this.onSaveModalClosed = options.onSaveModalClosed ?? null;
    this.lastMatchTracking = options.matchTracking ?? null;
    const isAiTurn = decisionPlayerId !== null && Boolean(configs[decisionPlayerId]?.isAi);
    this.lastRenderContext = { state, decisionPlayerId, busy: options.busy, isAiTurn };

    // Nếu AI vừa từ chối đề nghị đổi đất của người chơi -> mở lại bảng với nguyên lựa chọn + phản hồi
    if (options.reopenTradeWithFeedback?.feedback && !isAiTurn) {
      this.tradeDraft = {
        ...options.reopenTradeWithFeedback.offer,
        offerTileIndices: [...options.reopenTradeWithFeedback.offer.offerTileIndices],
        requestTileIndices: [...options.reopenTradeWithFeedback.offer.requestTileIndices],
      };
      this.tradeFeedback = options.reopenTradeWithFeedback.feedback;
      this.tradeModalOpen = true;
      this.assetModalOpen = false;
      this.skillConfirmOpen = false;
      this.bankruptcyConfirmOpen = false;
      this.modalRenderSignature = '';
    }

    // Khi đổi pha khỏi debt / pre_roll / post_roll, tự đóng các hộp thoại phụ
    if (state.phase !== 'debt') {
      this.bankruptcyConfirmOpen = false;
    }
    if (state.phase !== 'pre_roll' && state.phase !== 'post_roll') {
      this.assetModalOpen = false;
    }
    if (state.phase !== 'pre_roll' && state.phase !== 'post_roll' && state.phase !== 'buy_decision') {
      this.skillConfirmOpen = false;
    }
    if (state.phase !== 'pre_roll' && state.phase !== 'post_roll' && state.phase !== 'debt') {
      this.tradeModalOpen = false;
      this.tradeDraft = null;
      this.tradeFeedback = null;
    }

    this.renderCampaignObjectiveBanner(state);
    this.renderEventBanner(state);
    this.renderSideColumns(state, decisionPlayerId, configs, speechMap);
    this.spawnFloatingCashChanges(state);
    this.renderLog(state);
    this.renderActionBar(state, decisionPlayerId, options.busy || isAiTurn, options.errorMessage, isAiTurn);
    this.renderCardToast(options.activeCardToastId);
    this.renderTileDrawer(state, decisionPlayerId, options.selectedTileIndex, options.busy || isAiTurn);
    this.renderTutorialTip(options.tutorialTipId ?? null);
    if (!this.setupOpen && !this.pendingIntroPayload) {
      this.renderPhaseModals(state, decisionPlayerId, options.busy, isAiTurn);
    }
  }

  private extractEventMetric(effectSummary: string): string {
    const pctMatch = effectSummary.match(/([+-]?\d+\s*%)/);
    if (pctMatch) {
      const val = pctMatch[1].replace(/\s+/g, '');
      if (!val.startsWith('+') && !val.startsWith('-')) {
        if (/giảm/i.test(effectSummary)) return `-${val}`;
        if (/tăng/i.test(effectSummary)) return `+${val}`;
      }
      return val;
    }
    const multMatch = effectSummary.match(/([x×]\s*\d+)/i);
    if (multMatch) return multMatch[1].replace(/\s+/g, '').replace('x', '×');
    if (/gấp đôi/i.test(effectSummary)) return '×2';
    const numMatch = effectSummary.match(/([+-]?\d+)\s*(tr|triệu)/i);
    if (numMatch) {
      const sign = numMatch[1].startsWith('-') || numMatch[1].startsWith('+') ? '' : /giảm|trừ/i.test(effectSummary) ? '-' : '+';
      return `${sign}${numMatch[1]}`;
    }
    return '';
  }

  private extractCardMetric(card: { title: string; description: string }): string {
    const text = `${card.title} ${card.description}`;
    const moneyMatch = text.match(/(nhận|thưởng|trả|nộp|phạt|mất|thu|cộng|tặng|được)\s+(?:thêm\s+)?(\d[\d.]*)\s*(?:tr|triệu)/i);
    if (moneyMatch) {
      const verb = moneyMatch[1].toLowerCase();
      const isGain = verb === 'nhận' || verb === 'thưởng' || verb === 'thu' || verb === 'cộng' || verb === 'tặng' || verb === 'được';
      return `${isGain ? '+' : '-'}${moneyMatch[2]}`;
    }
    const eachMatch = text.match(/(\d[\d.]*)\s*(?:tr|triệu)\s*\/\s*(nhà|căn|người|ô)/i);
    if (eachMatch) {
      const isGain = /nhận|thu|được/i.test(text);
      return `${isGain ? '+' : '-'}${eachMatch[1]}`;
    }
    const tileNumMatch = text.match(/(?:ô|đến)\s*(?:#|số\s*)(\d+)/i);
    if (tileNumMatch) return `#${tileNumMatch[1]}`;
    if (/xuất phát/i.test(text)) return '+200';
    if (/kẹt xe/i.test(text)) return /thoát|miễn/i.test(text) ? 'FREE' : '#10';
    if (/lùi\s*(\d+)/i.test(text)) return `-${RegExp.$1}`;
    if (/tiến\s*(\d+)/i.test(text)) return `+${RegExp.$1}`;
    return '';
  }

  private clearRollingCashTimers(): void {
    this.cashAnimGen += 1;
    this.rollingCashTimers.forEach(({ rafId, guard }) => {
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      guard.finish();
    });
    this.rollingCashTimers.clear();
  }

  private spawnFlyingCoins(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    count: number,
    onFirstCoinArrive?: () => void,
  ): void {
    if (!this.floatingLayer) return;
    const speed = this.lastSpeedMultiplier;
    const duration = scaleAnimationDuration(750, speed, 180);
    const stagger = scaleAnimationDuration(55, speed, 14);
    const dx = toX - fromX;
    const dy = toY - fromY;
    const arcHeight = Math.min(130, Math.max(55, Math.hypot(dx, dy) * 0.22));
    const ctrlX = (fromX + toX) / 2;
    const ctrlY = Math.min(fromY, toY) - arcHeight;
    let firstNotified = false;

    for (let i = 0; i < count; i += 1) {
      const delay = i * stagger;
      const isFirst = i === 0;
      const coin = document.createElement('div');
      coin.className = 'flying-coin';
      coin.innerHTML = fluentImg('coin', 34);
      coin.style.left = `${fromX}px`;
      coin.style.top = `${fromY}px`;
      coin.style.opacity = '0';
      this.floatingLayer.appendChild(coin);

      let rafId: number | null = null;
      let startTimer: number | null = null;
      const cleanup = (): void => {
        if (startTimer !== null) {
          window.clearTimeout(startTimer);
          startTimer = null;
        }
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        coin.remove();
      };

      const guard = createAnimationGuard(
        () => {
          if (isFirst && !firstNotified) {
            firstNotified = true;
            onFirstCoinArrive?.();
          }
        },
        delay + duration + 220,
        cleanup,
        (cb, ms) => window.setTimeout(cb, ms),
        (id) => window.clearTimeout(id),
      );

      startTimer = window.setTimeout(() => {
        startTimer = null;
        if (guard.isFinished()) return;
        const startTime = performance.now();
        const step = (now: number): void => {
          if (guard.isFinished()) return;
          const t = Math.min(1, (now - startTime) / duration);
          // Quadratic Bezier curve from payer -> control -> receiver
          const inv = 1 - t;
          const x = inv * inv * fromX + 2 * inv * t * ctrlX + t * t * toX;
          const y = inv * inv * fromY + 2 * inv * t * ctrlY + t * t * toY;
          const scale = 0.85 + Math.sin(t * Math.PI) * 0.38;
          coin.style.left = `${x}px`;
          coin.style.top = `${y}px`;
          coin.style.opacity = t > 0.9 ? String(Math.max(0, (1 - t) / 0.1)) : '1';
          coin.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(2)})`;
          if (t < 1) {
            rafId = window.requestAnimationFrame(step);
          } else {
            guard.finish();
          }
        };
        rafId = window.requestAnimationFrame(step);
      }, delay);
    }
  }

  private spawnFloatingPopAtAnchor(playerId: number, delta: number): void {
    if (!this.floatingLayer) return;
    const anchor = this.root.querySelector<HTMLElement>(`[data-player-cash-anchor="${playerId}"]`);
    if (!anchor) return;
    const rootRect = this.root.getBoundingClientRect();
    const scaleX = rootRect.width > 0 ? this.root.clientWidth / rootRect.width : 1;
    const scaleY = rootRect.height > 0 ? this.root.clientHeight / rootRect.height : 1;
    const aRect = anchor.getBoundingClientRect();
    const x = (aRect.left + aRect.width / 2 - rootRect.left) * scaleX;
    const y = (aRect.top - rootRect.top) * scaleY;

    const el = document.createElement('div');
    el.className = `floating-cash-pop ${delta > 0 ? 'is-income' : 'is-expense'}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    const sign = delta > 0 ? '+' : '';
    el.innerHTML = `${fluentImg('coin', 20)} <span>${sign}${delta.toLocaleString('vi-VN')}</span>`;
    this.floatingLayer.appendChild(el);

    const duration = scaleAnimationDuration(1100, this.lastSpeedMultiplier, 320);
    el.style.animationDuration = `${duration}ms`;
    window.setTimeout(() => {
      el.remove();
    }, duration + 80);
  }

  private triggerCashAnchorHitPulse(playerId: number): void {
    const anchor = this.root.querySelector<HTMLElement>(`[data-player-cash-anchor="${playerId}"]`);
    if (!anchor) return;
    anchor.classList.remove('coin-hit-pulse');
    void anchor.offsetWidth;
    anchor.classList.add('coin-hit-pulse');
    window.setTimeout(() => {
      anchor.classList.remove('coin-hit-pulse');
    }, 360);
  }

  private animateCashCounter(playerId: number, fromCash: number, toCash: number): void {
    const anchor = this.root.querySelector<HTMLElement>(`[data-player-cash-anchor="${playerId}"]`);
    const valueEl = anchor?.querySelector<HTMLElement>('.stat-value.cash');
    if (!valueEl) return;

    const duration = scaleAnimationDuration(650, this.lastSpeedMultiplier, 120);
    const startTime = performance.now();
    let rafId: number | null = null;
    valueEl.textContent = fromCash.toLocaleString('vi-VN');

    const guard = createAnimationGuard(
      () => {
        this.rollingCashTimers.delete(playerId);
      },
      duration + 160,
      () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        valueEl.textContent = toCash.toLocaleString('vi-VN');
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );

    const entry = { rafId: null as number | null, guard };
    this.rollingCashTimers.set(playerId, entry);

    const step = (now: number): void => {
      if (guard.isFinished()) return;
      const rawT = Math.min(1, (now - startTime) / duration);
      // Ease-out cubic: nhanh đầu, chậm dần về đúng số đích
      const eased = 1 - Math.pow(1 - rawT, 3);
      valueEl.textContent = interpolateCashValue(fromCash, toCash, eased).toLocaleString('vi-VN');
      if (rawT < 1) {
        rafId = window.requestAnimationFrame(step);
        entry.rafId = rafId;
      } else {
        guard.finish();
      }
    };

    rafId = window.requestAnimationFrame(step);
    entry.rafId = rafId;
  }

  private spawnFloatingCashChanges(state: GameState): void {
    if (!this.floatingLayer) return;
    if (
      this.lastCashByPlayer === null ||
      this.lastTurnForFloatingCash < 0 ||
      state.turn < this.lastTurnForFloatingCash ||
      this.lastCashByPlayer.length !== state.players.length
    ) {
      this.clearRollingCashTimers();
      this.lastCashByPlayer = state.players.map((p) => p.cash);
      this.lastTurnForFloatingCash = state.turn;
      return;
    }

    this.clearRollingCashTimers();
    // Chỉ bỏ qua khi người chơi chủ động bật nút "Bỏ qua" trong game.
    const shouldSkip = this.lastSkipAnimations;

    if (!shouldSkip) {
      const rootRect = this.root.getBoundingClientRect();
      const scaleX = rootRect.width > 0 ? this.root.clientWidth / rootRect.width : 1;
      const scaleY = rootRect.height > 0 ? this.root.clientHeight / rootRect.height : 1;

      const getAnchorCenter = (playerId: number): { x: number; y: number } | null => {
        const anchor = this.root.querySelector<HTMLElement>(`[data-player-cash-anchor="${playerId}"]`);
        if (!anchor) return null;
        const aRect = anchor.getBoundingClientRect();
        return {
          x: (aRect.left + aRect.width / 2 - rootRect.left) * scaleX,
          y: (aRect.top + aRect.height / 2 - rootRect.top) * scaleY,
        };
      };

      const payers: number[] = [];
      const receivers: number[] = [];

      state.players.forEach((player, idx) => {
        const prev = this.lastCashByPlayer![idx];
        const delta = player.cash - prev;
        if (delta === 0) return;
        if (delta < 0) payers.push(player.id);
        if (delta > 0) receivers.push(player.id);
      });

      const hasTransfer = payers.length > 0 && receivers.length > 0;
      const delayedReceivers = new Set<number>();

      if (hasTransfer) {
        for (const receiverId of receivers) {
          delayedReceivers.add(receiverId);
          // Giữ số cũ của người nhận cho tới khi xu chạm thẻ
          const anchor = this.root.querySelector<HTMLElement>(`[data-player-cash-anchor="${receiverId}"]`);
          const valueEl = anchor?.querySelector<HTMLElement>('.stat-value.cash');
          if (valueEl) {
            valueEl.textContent = this.lastCashByPlayer[receiverId].toLocaleString('vi-VN');
          }
        }
      }

      // Luôn chạy ngay với người trả và các giao dịch một chiều (ngân hàng/thuế/+200)
      state.players.forEach((player, idx) => {
        const prev = this.lastCashByPlayer![idx];
        const delta = player.cash - prev;
        if (delta === 0) return;
        if (delayedReceivers.has(player.id)) return;

        this.spawnFloatingPopAtAnchor(player.id, delta);
        this.animateCashCounter(player.id, prev, player.cash);
      });

      // Xu vàng to, rõ bay vòng cung; tiền & badge của người nhận chỉ chạy khi xu chạm thẻ
      if (hasTransfer) {
        const myGen = this.cashAnimGen;
        const startedReceivers = new Set<number>();
        const prevCashSnapshot = [...this.lastCashByPlayer];
        const nextCashSnapshot = state.players.map((p) => p.cash);
        const maxPairs = Math.min(3, payers.length * receivers.length);
        let spawned = 0;

        const startReceiverEffect = (receiverId: number): void => {
          if (myGen !== this.cashAnimGen) return;
          if (startedReceivers.has(receiverId)) return;
          startedReceivers.add(receiverId);
          const prev = prevCashSnapshot[receiverId];
          const next = nextCashSnapshot[receiverId];
          const delta = next - prev;
          if (delta === 0) return;
          this.triggerCashAnchorHitPulse(receiverId);
          this.spawnFloatingPopAtAnchor(receiverId, delta);
          this.animateCashCounter(receiverId, prev, next);
        };

        for (const payerId of payers) {
          for (const receiverId of receivers) {
            if (spawned >= maxPairs) break;
            const fromPos = getAnchorCenter(payerId);
            const toPos = getAnchorCenter(receiverId);
            if (!fromPos || !toPos) {
              startReceiverEffect(receiverId);
              continue;
            }
            const delta = Math.abs(nextCashSnapshot[receiverId] - prevCashSnapshot[receiverId]);
            const coinCount = delta >= 400 ? 6 : delta >= 150 ? 5 : 4;
            this.spawnFlyingCoins(fromPos.x, fromPos.y, toPos.x, toPos.y, coinCount, () => {
              startReceiverEffect(receiverId);
            });
            spawned += 1;
          }
        }

        // Bảo hiểm cho người nhận không nằm trong cặp maxPairs
        for (const receiverId of receivers) {
          if (!startedReceivers.has(receiverId)) {
            const isSpawned = spawned > 0;
            if (!isSpawned) {
              startReceiverEffect(receiverId);
            } else {
              // Vẫn đảm bảo số tiền người nhận được cập nhật sau khi lượt bay đầu tiên xong
              const delay = scaleAnimationDuration(750, this.lastSpeedMultiplier, 180) + 20;
              const entry = {
                rafId: null as number | null,
                guard: createAnimationGuard(
                  () => {
                    this.rollingCashTimers.delete(receiverId);
                    startReceiverEffect(receiverId);
                  },
                  delay,
                  undefined,
                  (cb, ms) => window.setTimeout(cb, ms),
                  (id) => window.clearTimeout(id),
                ),
              };
              if (!this.rollingCashTimers.has(receiverId)) {
                this.rollingCashTimers.set(receiverId, entry);
              }
            }
          }
        }
      }
    }

    this.lastCashByPlayer = state.players.map((p) => p.cash);
    this.lastTurnForFloatingCash = state.turn;
  }

  private renderCampaignObjectiveBanner(state: GameState): void {
    const campaign = state.campaign;
    if (!campaign) {
      this.campaignHost.innerHTML = '';
      return;
    }

    const cfg = CAMPAIGN_CHAPTERS[campaign.chapterId];
    const humanId = campaign.humanPlayerId;
    const netWorth = getDisplayNetWorth(state, humanId);
    const pct = Math.max(0, Math.min(100, Math.round((netWorth / campaign.targetNetWorth) * 100)));
    const roundsLeft = Math.max(0, campaign.maxRounds - state.round + 1);
    const netWorthMet = netWorth >= campaign.targetNetWorth;

    let subGoalText = '';
    let subGoalMet = false;
    const req = cfg.winRequirement;
    if (req.minFullGroups !== undefined) {
      const owned = countOwnedFullGroups(state, humanId);
      subGoalMet = owned >= req.minFullGroups;
      subGoalText = `Nhóm màu đủ: ${owned}/${req.minFullGroups}`;
    } else if (req.requiredGroupOrStations) {
      const hasGroup = ownsFullGroup(state, humanId, req.requiredGroupOrStations.group);
      const stCount = countOwnedStations(state, humanId);
      subGoalMet = hasGroup || stCount >= req.requiredGroupOrStations.minStations;
      subGoalText = hasGroup
        ? `Đã đủ nhóm ${req.requiredGroupOrStations.group}`
        : `Nhóm ${req.requiredGroupOrStations.group} hoặc Bến/Ga: ${stCount}/${req.requiredGroupOrStations.minStations}`;
    } else if (req.minHotels !== undefined) {
      const hotels = countPlayerBuildings(state, humanId).hotels;
      subGoalMet = hotels >= req.minHotels;
      subGoalText = `Cao ốc: ${hotels}/${req.minHotels}`;
    } else if (req.requireRank1AtTimeout) {
      const ranked = [...state.players]
        .filter((p) => !p.bankrupt)
        .sort((a, b) => getDisplayNetWorth(state, b.id) - getDisplayNetWorth(state, a.id));
      const rank = ranked.findIndex((p) => p.id === humanId) + 1;
      subGoalMet = rank === 1;
      subGoalText = `Hạng #${rank > 0 ? rank : state.players.length} (cần Hạng 1 khi hết vòng)`;
    }

    this.campaignHost.innerHTML = `
      <div class="campaign-objective-bar ${state.eventsEnabled ? 'has-event-banner' : ''} hud-interactive" title="${escapeHtml(cfg.winConditionSummary)}">
        <div class="camp-obj-left">
          <span class="camp-obj-badge">C${cfg.chapterNumber} • ${escapeHtml(cfg.name)}</span>
          <span class="camp-obj-rounds ${roundsLeft <= 5 ? 'is-urgent' : ''}">Còn <strong>${roundsLeft}</strong> vòng (${state.round}/${campaign.maxRounds})</span>
        </div>
        <div class="camp-obj-progress-wrap">
          <div class="camp-obj-progress-text">
            <span>Tài sản: <strong class="${netWorthMet ? 'text-income' : ''}">${formatMoney(netWorth)}</strong> / ${formatMoney(campaign.targetNetWorth)}</span>
            <span class="camp-obj-subgoal ${subGoalMet ? 'is-met' : ''}">${subGoalMet ? `${svgIcon('check_circle', 15)}` : `${svgIcon('target', 15)}`} ${escapeHtml(subGoalText)}</span>
          </div>
          <div class="camp-obj-bar-track">
            <div class="camp-obj-bar-fill ${netWorthMet ? 'is-met' : ''}" style="width:${pct}%;"></div>
          </div>
        </div>
      </div>
    `;
  }

  private renderEventBanner(state: GameState): void {
    if (!state.eventsEnabled) {
      this.eventHost.innerHTML = '';
      return;
    }

    const active = getActiveCityEventInfo(state);
    const upcoming = getUpcomingCityEventInfo(state);

    if (active) {
      const metric = this.extractEventMetric(active.effectSummary);
      this.eventHost.innerHTML = `
        <div class="event-banner event-active hud-interactive" title="${escapeHtml(`${active.name}: ${active.effectSummary}`)}">
          <div class="event-banner-icon">${fluentForSymbol(active.icon, 34)}</div>
          <div class="event-banner-body">
            <span class="event-state-pill is-active">Đang diễn ra</span>
            <strong class="event-name-text">${escapeHtml(active.name)}</strong>
            ${metric ? `<span class="event-metric-chip">${escapeHtml(metric)}</span>` : ''}
          </div>
          <div class="event-banner-timer" title="Còn ${active.remainingRounds} vòng">
            ${fluentImg('hourglass', 20)}
            <span class="event-timer-num">${active.remainingRounds}</span>
          </div>
        </div>
      `;
      return;
    }

    if (upcoming) {
      const metric = this.extractEventMetric(upcoming.effectSummary);
      const startsIn = Math.max(0, upcoming.startRound - state.round);
      this.eventHost.innerHTML = `
        <div class="event-banner event-upcoming hud-interactive" title="${escapeHtml(`Sắp tới vòng ${upcoming.startRound} — ${upcoming.name}: ${upcoming.effectSummary}`)}">
          <div class="event-banner-icon">${fluentForSymbol(upcoming.icon, 34)}</div>
          <div class="event-banner-body">
            <span class="event-state-pill is-upcoming">Sắp tới</span>
            <strong class="event-name-text">${escapeHtml(upcoming.name)}</strong>
            ${metric ? `<span class="event-metric-chip is-warn">${escapeHtml(metric)}</span>` : ''}
          </div>
          <div class="event-banner-timer" title="Bắt đầu sau ${startsIn} vòng">
            ${fluentImg('hourglass', 20)}
            <span class="event-timer-num">${startsIn}</span>
          </div>
        </div>
      `;
      return;
    }

    // Ẩn hẳn khi không có sự kiện để lộ Chợ Bến Thành giữa bàn
    this.eventHost.innerHTML = '';
  }

  private renderSideColumns(
    state: GameState,
    decisionPlayerId: number | null,
    configs: AiSlotConfig[],
    speechMap: Record<number, AiSpeechState | undefined>,
  ): void {
    const leftHeader = `
      <div class="side-header hud-interactive">
        <div class="game-meta-row">
          <span class="meta-pill meta-pill-icon" title="Vòng hiện tại">${fluentImg('hourglass', 16)} ${state.campaign ? `${state.round}/${state.campaign.maxRounds}` : `${state.round}`}</span>
        </div>
        <div class="side-header-actions">
          <button class="btn btn-sm btn-outline" id="btn-open-achievements" type="button" title="Thành tích & Quân cờ">${fluentImg('trophy', 17)}</button>
          <button class="btn btn-sm btn-outline" id="btn-open-save" type="button" title="Lưu / Tải">${fluentImg('save', 16)} Lưu</button>
          <button class="btn btn-sm" id="btn-new-game" type="button">Ván mới</button>
        </div>
      </div>
    `;

    const audioSettings = getAudioSettings();
    const allMuted = isSoundMuted();
    const musicPct = Math.round(audioSettings.musicVolume * 100);
    const sfxPct = Math.round(audioSettings.sfxVolume * 100);
    const audioPopoverHtml = this.audioPopoverOpen
      ? `
        <div class="audio-popover hud-interactive" id="audio-settings-popover">
          <div class="audio-popover-head">
            <strong>Âm thanh</strong>
            <button class="audio-popover-close" id="btn-close-audio-popover" type="button" aria-label="Đóng">×</button>
          </div>
          <div class="audio-row">
            <button class="speed-btn ${audioSettings.musicMuted ? '' : 'active'}" id="btn-toggle-music" type="button" title="Bật/tắt nhạc nền">
              ${audioSettings.musicMuted ? svgIcon('sound_off', 14) : svgIcon('sound_on', 14)} Nhạc nền
            </button>
            <input class="audio-slider" id="slider-music-vol" type="range" min="0" max="100" step="5" value="${audioSettings.musicMuted ? 0 : musicPct}" aria-label="Âm lượng nhạc nền" />
            <span class="audio-pct" id="label-music-pct">${audioSettings.musicMuted ? 0 : musicPct}%</span>
          </div>
          <div class="audio-row">
            <button class="speed-btn ${audioSettings.sfxMuted ? '' : 'active'}" id="btn-toggle-sfx" type="button" title="Bật/tắt hiệu ứng">
              ${audioSettings.sfxMuted ? svgIcon('sound_off', 14) : svgIcon('sound_on', 14)} Hiệu ứng
            </button>
            <input class="audio-slider" id="slider-sfx-vol" type="range" min="0" max="100" step="5" value="${audioSettings.sfxMuted ? 0 : sfxPct}" aria-label="Âm lượng hiệu ứng" />
            <span class="audio-pct" id="label-sfx-pct">${audioSettings.sfxMuted ? 0 : sfxPct}%</span>
          </div>
        </div>
      `
      : '';

    const speedStates = getSpeedButtonStates(this.lastSpeedMultiplier, this.lastSkipAnimations);
    const rightHeader = `
      <div class="side-header hud-interactive audio-anchor">
        <div class="game-meta-row">
          <span class="bank-pill" title="Nhà còn lại"><img class="fluent-icon" src="${HOUSE_ICON_URL}" width="20" height="20" alt="" /> ${state.bank.houses}/${GAME_RULES.bankHouses}</span>
          <span class="bank-pill bank-pill-hotel" title="Cao ốc còn lại"><img class="fluent-icon" src="${HOTEL_ICON_URL}" width="20" height="20" alt="" /> ${state.bank.hotels}/${GAME_RULES.bankHotels}</span>
        </div>
        <div class="speed-controls">
          ${([1, 2, 4] as const)
            .map(
              (s) =>
                `<button class="speed-btn ${speedStates.activeSpeed === s ? 'active' : ''}" data-speed="${s}" type="button">${s}×</button>`,
            )
            .join('')}
          <button class="speed-btn speed-skip ${speedStates.skipActive ? 'active' : ''}" id="btn-toggle-skip" type="button" title="Bỏ qua hoạt ảnh xúc xắc và quân cờ">${svgIcon('skip', 15)}</button>
          <button class="speed-btn ${allMuted ? '' : 'active'}" id="btn-toggle-mute" type="button" title="Chỉnh âm lượng nhạc & hiệu ứng">${allMuted ? `${svgIcon('sound_off', 15)}` : `${svgIcon('sound_on', 15)}`}</button>
        </div>
        ${audioPopoverHtml}
      </div>
    `;

    this.leftPlayersHost.innerHTML =
      leftHeader +
      this.renderPlayerCard(state, 0, decisionPlayerId, configs[0], speechMap[0]) +
      this.renderPlayerCard(state, 1, decisionPlayerId, configs[1], speechMap[1]);

    this.rightPlayersHost.innerHTML =
      rightHeader +
      this.renderPlayerCard(state, 2, decisionPlayerId, configs[2], speechMap[2]) +
      this.renderPlayerCard(state, 3, decisionPlayerId, configs[3], speechMap[3]);

    this.leftPlayersHost.querySelector('#btn-open-achievements')?.addEventListener('click', () => {
      this.openAchievementsModal(false);
    });
    this.leftPlayersHost.querySelector('#btn-open-save')?.addEventListener('click', () => {
      this.openSaveModal(false);
    });
    this.leftPlayersHost.querySelector('#btn-new-game')?.addEventListener('click', () => {
      this.callbacks.onNewGameRequest();
    });

    this.rightPlayersHost.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const speed = Number(btn.dataset.speed) as 1 | 2 | 4;
        if (this.lastSkipAnimations) this.callbacks.onSkipAnimationsChange(false);
        this.callbacks.onSpeedChange(speed);
      });
    });
    this.rightPlayersHost.querySelector('#btn-toggle-skip')?.addEventListener('click', () => {
      this.callbacks.onSkipAnimationsChange(!this.lastSkipAnimations);
    });
    this.rightPlayersHost.querySelector('#btn-toggle-mute')?.addEventListener('click', () => {
      this.audioPopoverOpen = !this.audioPopoverOpen;
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderSideColumns(ctx.state, ctx.decisionPlayerId, this.lastPlayerConfigs, this.lastSpeechMap);
      }
    });
    this.rightPlayersHost.querySelector('#btn-close-audio-popover')?.addEventListener('click', () => {
      this.audioPopoverOpen = false;
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderSideColumns(ctx.state, ctx.decisionPlayerId, this.lastPlayerConfigs, this.lastSpeechMap);
      }
    });
    this.rightPlayersHost.querySelector('#btn-toggle-music')?.addEventListener('click', () => {
      const cur = getAudioSettings();
      setMusicMuted(!cur.musicMuted);
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderSideColumns(ctx.state, ctx.decisionPlayerId, this.lastPlayerConfigs, this.lastSpeechMap);
      }
    });
    this.rightPlayersHost.querySelector('#btn-toggle-sfx')?.addEventListener('click', () => {
      const cur = getAudioSettings();
      setSfxMuted(!cur.sfxMuted);
      if (this.lastRenderContext) {
        const ctx = this.lastRenderContext;
        this.renderSideColumns(ctx.state, ctx.decisionPlayerId, this.lastPlayerConfigs, this.lastSpeechMap);
      }
    });
    const musicSlider = this.rightPlayersHost.querySelector<HTMLInputElement>('#slider-music-vol');
    musicSlider?.addEventListener('input', () => {
      const pct = Number(musicSlider.value);
      setMusicVolume(pct / 100);
      const lbl = this.rightPlayersHost.querySelector('#label-music-pct');
      if (lbl) lbl.textContent = `${pct}%`;
      const btn = this.rightPlayersHost.querySelector('#btn-toggle-music');
      if (btn) btn.classList.toggle('active', pct > 0);
    });
    const sfxSlider = this.rightPlayersHost.querySelector<HTMLInputElement>('#slider-sfx-vol');
    sfxSlider?.addEventListener('input', () => {
      const pct = Number(sfxSlider.value);
      setSfxVolume(pct / 100);
      const lbl = this.rightPlayersHost.querySelector('#label-sfx-pct');
      if (lbl) lbl.textContent = `${pct}%`;
      const btn = this.rightPlayersHost.querySelector('#btn-toggle-sfx');
      if (btn) btn.classList.toggle('active', pct > 0);
    });

    this.root.querySelectorAll<HTMLElement>('[data-prop-tile]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.propTile);
        if (Number.isInteger(idx)) {
          this.callbacks.onSelectTile(idx);
        }
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-use-tactic-card]').forEach((el) => {
      el.addEventListener('click', () => {
        if (!this.lastRenderContext || this.lastRenderContext.busy) return;
        const pid = Number(el.dataset.useTacticPlayer);
        const cid = el.dataset.useTacticCard as TacticCardId;
        if (!Number.isInteger(pid) || !cid) return;
        if (cid === 'instant_cash_100') {
          this.callbacks.onAction(pid, { type: 'use_tactic_instant_cash' });
          return;
        }
        this.activeTacticPicker = { playerId: pid, cardId: cid };
        this.modalRenderSignature = '';
        this.renderActiveTacticPickerModal(this.lastRenderContext.state, pid, cid);
      });
    });
  }

  private getTacticFluentIcon(cid: TacticCardId): FluentIconName {
    switch (cid) {
      case 'half_rent':
        return 'shield';
      case 'step_adjust':
        return 'compass';
      case 'defer_debt':
        return 'hourglass';
      case 'tax_free':
        return 'scroll';
      case 'instant_cash_100':
        return 'money_bag';
      case 'free_rent':
        return 'fate';
      case 'go_to_station':
        return 'bus';
      case 'choose_dice':
        return 'dice';
      case 'free_house':
        return 'house';
      case 'free_land':
        return 'gem';
    }
  }

  private renderPlayerCard(
    state: GameState,
    playerId: number,
    decisionPlayerId: number | null,
    slotConfig?: AiSlotConfig,
    speech?: AiSpeechState,
  ): string {
    const player = state.players[playerId];
    if (!player) return '';
    const ch = this.characters[playerId] ?? this.characters[0];
    const isActive = player.id === decisionPlayerId && state.phase !== 'game_over';
    const tile = getTile(player.position);
    const netWorth = getDisplayNetWorth(state, player.id);
    const expression: AiExpression = speech?.expression ?? 'neutral';
    const avatarSrc =
      this.expressionAvatarUris[playerId]?.[expression] ?? this.avatarUris[playerId];

    const ownedTiles = BOARD_TILES.filter(
      (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === player.id,
    ).map((t) => {
      const prop = state.properties[t.index];
      const group = t.kind === 'property' ? t.group : t.kind;
      return {
        tileIndex: t.index,
        group: getUiPropertyGroupKey(group),
        name: t.name,
        houses: prop.houses,
        hasHotel: prop.hasHotel,
        mortgaged: prop.mortgaged,
      };
    });
    const ownedGroups = getOwnedGroupSummaries(ownedTiles);

    const badges: string[] = [];
    if (player.bankrupt) {
      badges.push('<span class="player-badge badge-bankrupt" title="Phá sản">✕</span>');
    }
    if (slotConfig?.isAi) {
      badges.push(
        `<span class="player-badge badge-ai" title="AI • ${AI_DIFFICULTIES[slotConfig.difficulty].label}">${fluentImg('robot', 16)}</span>`,
      );
    }
    if (player.inJail && !player.bankrupt) {
      badges.push(
        `<span class="player-badge badge-jail" title="Kẹt xe ${player.jailTurns}/${GAME_RULES.maxJailTurns}">${fluentImg('traffic', 16)} ${player.jailTurns}/${GAME_RULES.maxJailTurns}</span>`,
      );
    }
    if (player.jailFreeCards.length > 0 && !player.bankrupt) {
      badges.push(
        `<span class="player-badge badge-card" title="Thẻ thoát kẹt xe">${fluentImg('ticket', 16)} ${player.jailFreeCards.length}</span>`,
      );
    }

    const skillMedallions: string[] = [];
    if (state.skillsEnabled && player.skillId && !player.bankrupt) {
      const sk = CHARACTER_SKILLS[player.skillId];
      const cooldown = getSkillCooldownRemaining(state, player);
      const skillFluent: FluentIconName =
        player.skillId === 'player_main'
          ? 'bus'
          : player.skillId === 'co_sau'
            ? 'tag'
            : player.skillId === 'chu_tu'
              ? 'chart'
              : 'flame';
      const isCooling = cooldown > 0;
      skillMedallions.push(`
        <span
          class="round-medallion skill-medallion ${isCooling ? 'is-cooldown' : 'is-ready'}"
          title="${escapeHtml(sk.activeName)}${isCooling ? ` (hồi còn ${cooldown} vòng)` : ' (sẵn sàng)'} — ${escapeHtml(sk.activeDescription)}"
        >
          ${fluentImg(skillFluent, 34)}
          ${isCooling ? `<span class="medallion-cd-num">${cooldown}</span>` : ''}
        </span>
      `);
      if (player.skillId === 'player_main' && player.buyDiscountExpiresRound !== null && state.round <= player.buyDiscountExpiresRound) {
        skillMedallions.push(
          `<span class="round-buff-chip" title="Giảm 15% (≤45 tr) hết vòng ${player.buyDiscountExpiresRound}">${fluentImg('tag', 15)} -15%</span>`,
        );
      }
      if (player.activeBuyDiscount) {
        skillMedallions.push(
          `<span class="round-buff-chip" title="Giảm 25% (≤80 tr)">${fluentImg('tag', 15)} -25%</span>`,
        );
      }
      if (player.bonusRollQueued) {
        skillMedallions.push(
          `<span class="round-buff-chip" title="+1 lượt đổ thưởng">${fluentImg('dice', 15)} +1</span>`,
        );
      }
    }

    const tacticMedallions: string[] = [];
    if (state.tacticsEnabled && !player.bankrupt) {
      const isHumanOwnTurn =
        !slotConfig?.isAi &&
        player.id === decisionPlayerId &&
        (state.phase === 'pre_roll' || state.phase === 'post_roll');
      for (let slotIdx = 0; slotIdx < TACTIC_RULES.maxCards; slotIdx += 1) {
        const cid = player.tacticCards[slotIdx];
        if (cid) {
          const cardCfg = TACTIC_CARDS[cid];
          const rarityCfg = TACTIC_RARITIES[cardCfg.rarity];
          const tFluent = this.getTacticFluentIcon(cid);
          const canClickUse = isHumanOwnTurn && Boolean(cardCfg.activeUsable);
          if (canClickUse) {
            tacticMedallions.push(
              `<button type="button" class="round-medallion tactic-medallion is-filled is-clickable rarity-${cardCfg.rarity}" data-use-tactic-card="${cid}" data-use-tactic-player="${player.id}" style="border-color:${rarityCfg.color};background:${rarityCfg.bgTint};" title="${escapeHtml(`${cardCfg.name} (${rarityCfg.name}) — Bấm để dùng: ${cardCfg.description}`)}">${fluentImg(tFluent, 30)}</button>`,
            );
          } else {
            tacticMedallions.push(
              `<span class="round-medallion tactic-medallion is-filled rarity-${cardCfg.rarity}" style="border-color:${rarityCfg.color};background:${rarityCfg.bgTint};" title="${escapeHtml(`${cardCfg.name} (${rarityCfg.name}): ${cardCfg.description}`)}">${fluentImg(tFluent, 30)}</span>`,
            );
          }
        } else {
          tacticMedallions.push(
            `<span class="round-medallion tactic-medallion is-empty" title="Ô thẻ mưu kế trống"></span>`,
          );
        }
      }
      if (player.deferredDebt) {
        const roundsLeft = Math.max(0, player.deferredDebt.dueRound - state.round);
        tacticMedallions.push(
          `<span class="round-buff-chip is-debt" title="Nợ hoãn ${player.deferredDebt.amount} tr • còn ${roundsLeft} vòng">${fluentImg('hourglass', 15)} -${player.deferredDebt.amount}</span>`,
        );
      }
    }

    const medallionRowHtml =
      skillMedallions.length > 0 || tacticMedallions.length > 0
        ? `<div class="player-medallion-row">${skillMedallions.join('')}${
            skillMedallions.length > 0 && tacticMedallions.length > 0
              ? '<span class="medallion-divider" aria-hidden="true"></span>'
              : ''
          }${tacticMedallions.join('')}</div>`
        : '';

    const manyOwned = ownedTiles.length > 14;
    const chipsHtml =
      ownedGroups.length === 0
        ? `<span class="prop-empty-slot" title="Chưa có đất">${fluentImg('house', 22)} 0</span>`
        : ownedGroups
            .map((group) => {
              const groupTiles = group.tileIndices.map((idx) => BOARD_TILES[idx]);
              const representative = groupTiles[0];
              const color = representative ? getTileColor(representative) : '#64748b';
              const names = group.names.join(' • ');
              const buildTip = group.hotels > 0
                ? ` • ${group.hotels} cao ốc`
                : group.houses > 0
                  ? ` • ${group.houses} nhà`
                  : '';
              const mortTip = group.mortgaged > 0 ? ` • ${group.mortgaged} thế chấp` : '';
              const groupArt = representative?.kind === 'property'
                ? getGroupIconUrl(representative.group)
                : null;
              const art = group.key === 'station'
                ? fluentImg('bus', manyOwned ? 18 : 22)
                : group.key === 'utility'
                  ? fluentImg('bolt', manyOwned ? 18 : 22)
                  : group.hotels > 0
                    ? `<img class="swatch-art" src="${HOTEL_ICON_URL}" alt="" />`
                    : group.houses > 0
                      ? `<img class="swatch-art" src="${HOUSE_ICON_URL}" alt="" />`
                      : groupArt
                        ? `<img class="swatch-art is-land" src="${groupArt}" alt="" />`
                        : fluentImg('house', 18, 'swatch-land-fallback');
              const groupLabel = group.key === 'station' ? 'Bến/Ga/Sân bay' : group.key === 'utility' ? 'Tiện ích' : group.key;
              return `
                <button type="button" class="prop-swatch prop-swatch-visual prop-group-swatch ${group.mortgaged > 0 ? 'mortgaged' : ''} ${group.hotels > 0 ? 'has-hotel' : ''}" data-prop-tile="${group.tileIndices[0]}" style="--swatch-color:${color};" title="${escapeHtml(`${names}${buildTip}${mortTip}`)}" aria-label="${escapeHtml(`${groupLabel}: ${group.count} ô${buildTip}${mortTip}. ${names}`)}">
                  <span class="swatch-band"></span>
                  <span class="swatch-visual-body">${art}</span>
                  <span class="prop-group-count">${group.count}</span>
                  ${group.houses > 0 ? `<span class="prop-group-buildings">${group.houses}</span>` : ''}
                  ${group.hotels > 0 ? `<span class="prop-group-buildings has-hotel">${group.hotels}</span>` : ''}
                  ${group.mortgaged > 0 ? `<span class="swatch-lock">${fluentImg('lock', 10)}</span>` : ''}
                </button>
              `;
            })
            .join('');

    const speechHtml = speech?.text
      ? `<div class="ai-speech-bubble">“${escapeHtml(speech.text)}”</div>`
      : '';

    return `
      <div class="player-card player-card-visual hud-interactive ${isActive ? 'active' : ''} ${player.bankrupt ? 'bankrupt' : ''}" data-player-card="${player.id}" title="${escapeHtml(tile.name)}">
        ${player.bankrupt ? '<div class="bankrupt-stamp" aria-hidden="true">PHÁ SẢN</div>' : ''}
        <div class="player-top">
          <div class="player-avatar" style="border-color:${ch.color};background:${ch.accentColor};">
            <img src="${avatarSrc}" alt="${escapeHtml(player.name)}" />
          </div>
          <div class="player-title-wrap">
            <div class="player-name" style="color:${ch.color};">${escapeHtml(player.name)}</div>
            <div class="player-badges-row">${badges.join('')}</div>
          </div>
        </div>
        ${speechHtml}

        <div class="player-stats player-stats-visual">
          <div class="stat-box stat-box-visual" data-player-cash-anchor="${player.id}" title="Tiền mặt">
            ${fluentImg('money_bag', 32, 'stat-fluent-icon')}
            <span class="stat-value cash">${player.cash.toLocaleString('vi-VN')}</span>
          </div>
          <div class="stat-box stat-box-visual" title="Tổng tài sản">
            ${fluentImg('gem', 30, 'stat-fluent-icon')}
            <span class="stat-value">${netWorth.toLocaleString('vi-VN')}</span>
          </div>
        </div>

        ${medallionRowHtml}

        <div class="prop-chips prop-chips-visual ${manyOwned ? 'is-many' : ''}">${chipsHtml}</div>
      </div>
    `;
  }

  private classifyLogFlow(entry: GameLogEntry): 'income' | 'expense' | 'neutral' {
    const msg = entry.message;
    switch (entry.type) {
      case 'buy':
      case 'build':
      case 'rent':
      case 'tax':
      case 'debt':
      case 'bankruptcy':
        return 'expense';
      case 'sell':
        return 'income';
      case 'mortgage':
        return msg.includes('thế chấp') ? 'income' : 'expense';
      case 'move':
        return msg.includes('nhận ') ? 'income' : 'neutral';
      case 'card':
        if (msg.includes('nhận ')) return 'income';
        if (msg.includes('sửa chữa') || msg.includes('phải trả') || msg.includes('nộp ')) {
          return 'expense';
        }
        return 'neutral';
      case 'jail':
        return msg.includes('trả ') ? 'expense' : 'neutral';
      case 'auction':
        return msg.includes('thắng đấu giá') ? 'expense' : 'neutral';
      case 'skill':
        return msg.includes('nhận ') && msg.includes('triệu') ? 'income' : 'neutral';
      case 'tactic':
        if (msg.includes('quá hạn')) return 'expense';
        return 'neutral';
      case 'event':
        return 'neutral';
      default:
        return 'neutral';
    }
  }

  private formatLogMessageHtml(
    entry: GameLogEntry,
    playerMeta: ReadonlyArray<{ name: string; color: string }>,
  ): string {
    const escapedPlayers = playerMeta
      .filter((p) => p.name.length > 0)
      .sort((a, b) => b.name.length - a.name.length);

    let html = escapeHtml(entry.message);
    if (escapedPlayers.length === 0) return html;

    // Dùng token tạm để không thay thế lồng nhau khi tên người chơi giống nhau một phần
    const placeholders: string[] = [];
    for (const p of escapedPlayers) {
      const escapedName = escapeHtml(p.name);
      if (!html.includes(escapedName)) continue;
      const idx = placeholders.length;
      placeholders.push(`<strong class="log-actor" style="color:${p.color};">${escapedName}</strong>`);
      html = html.split(escapedName).join(`\u0000${idx}\u0000`);
    }

    placeholders.forEach((replacement, idx) => {
      html = html.split(`\u0000${idx}\u0000`).join(replacement);
    });
    return html;
  }

  private renderLog(state: GameState): void {
    if (state.log.length === this.lastLogLength) return;
    if (this.lastLogLength >= 0 && state.log.length > this.lastLogLength && !this.logPopoverOpen) {
      this.logUnreadCount += state.log.length - this.lastLogLength;
    } else if (state.log.length < this.lastLogLength) {
      this.logUnreadCount = 0;
    }
    this.lastLogLength = state.log.length;
    this.updateLogPopoverVisibility();

    const playerMeta = state.players.map((p) => ({
      name: p.name,
      color: this.characters[p.id]?.color ?? '#1E293B',
    }));

    const recent = state.log.slice(-80);
    this.logList.innerHTML = recent
      .map((entry) => {
        const flow = this.classifyLogFlow(entry);
        const formattedMsg = this.formatLogMessageHtml(entry, playerMeta);
        return `
          <div class="log-item log-${entry.type} log-flow-${flow}">
            <span class="log-round">[V${entry.round}]</span>${formattedMsg}
          </div>
        `;
      })
      .join('');
    if (this.logPopoverOpen) {
      this.logList.scrollTop = this.logList.scrollHeight;
    }
  }

  private renderActionBar(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
    errorMessage: string | null,
    isAiTurn = false,
  ): void {
    const phaseLabels: Record<GameState['phase'], string> = {
      pre_roll: 'Xúc xắc',
      step_adjust: '±1 bước',
      rent_decision: 'Giảm thuê',
      tactic_choice: 'Mưu kế',
      buy_decision: 'Mua đất',
      auction: 'Đấu giá',
      debt: 'Trả nợ',
      post_roll: 'Lượt xong',
      trade_response: 'Đổi đất',
      game_over: 'Kết thúc',
    };

    this.root.querySelector('#hud-phase-label')!.textContent = phaseLabels[state.phase];

    const player =
      decisionPlayerId !== null ? state.players.find((p) => p.id === decisionPlayerId) ?? null : null;
    const playerColor = player ? this.characters[player.id]?.color ?? '#0f172a' : '#0f172a';
    const turnActorEl = this.root.querySelector('#hud-turn-actor');
    if (turnActorEl) {
      turnActorEl.innerHTML = player
        ? `<span class="actor-dot" style="background:${playerColor};"></span><strong>${escapeHtml(player.name)}</strong>${isAiTurn ? ` ${svgIcon('robot', 14)}` : ''}`
        : '';
    }

    this.actionStatus.innerHTML = errorMessage
      ? `<span class="action-error">${svgIcon('warn', 15)} ${escapeHtml(errorMessage)}</span>`
      : '';

    const tileBtn = (
      cls: string,
      attrs: string,
      iconName: FluentIconName,
      label: string,
      chip = '',
      title = '',
    ) => `
      <button class="btn action-tile-btn ${cls}" ${attrs} ${title ? `title="${escapeHtml(title)}"` : ''}>
        <span class="action-tile-icon">${fluentImg(iconName, 34)}</span>
        <span class="action-tile-label">${escapeHtml(label)}</span>
        ${chip ? `<span class="action-tile-chip">${escapeHtml(chip)}</span>` : ''}
      </button>
    `;

    if (!player || state.phase === 'game_over') {
      this.actionButtons.innerHTML = tileBtn(
        'btn-success action-tile-wide',
        'id="btn-bar-new-game" type="button"',
        'refresh',
        'Ván mới',
      );
      this.actionButtons.querySelector('#btn-bar-new-game')?.addEventListener('click', () => {
        this.callbacks.onNewGameRequest();
      });
      return;
    }

    const disabledAttr = busy ? 'disabled' : '';
    let html = '';

    const buildSkillTileHtml = (): string => {
      if (!state.skillsEnabled || !player.skillId || !validateUseActiveSkill(state, player.id).ok) {
        return '';
      }
      const sk = CHARACTER_SKILLS[player.skillId];
      let iconName: FluentIconName = 'bolt';
      let chip = '';
      if (player.skillId === 'player_main') {
        iconName = 'bus';
      } else if (player.skillId === 'co_sau') {
        iconName = 'tag';
        chip = '-25%';
      } else if (player.skillId === 'chu_tu') {
        iconName = 'chart';
        chip = `+${getChuTuActiveSkillCash(state, player.id)}`;
      } else if (player.skillId === 'anh_bay') {
        iconName = 'flame';
        chip = player.inJail ? 'FREE' : '+1';
      }
      return tileBtn(
        'btn-skill',
        `data-act="use_active_skill" ${disabledAttr}`,
        iconName,
        'Kỹ năng',
        chip,
        `${sk.activeName}: ${sk.activeDescription}`,
      );
    };

    const buildDeferredDebtTileHtml = (): string => {
      if (!state.tacticsEnabled || !player.deferredDebt) return '';
      const canPayEarly = validatePayDeferredDebt(state, player.id).ok;
      return tileBtn(
        'btn-warning',
        `data-act="pay_deferred_debt" ${disabledAttr} ${!canPayEarly ? 'disabled' : ''}`,
        'hourglass',
        'Trả nợ',
        `-${player.deferredDebt.amount}`,
        `Hạn vòng ${player.deferredDebt.dueRound}`,
      );
    };

    if (state.phase === 'pre_roll') {
      const aliveOthers = state.players.filter((p) => !p.bankrupt && p.id !== player.id);
      html += tileBtn('btn-primary action-tile-hero', `data-act="roll_dice" ${disabledAttr}`, 'dice', 'Xúc xắc', 'Space', 'Đổ xúc xắc (Space)');
      if (player.inJail) {
        html += tileBtn(
          'btn-warning',
          `data-act="pay_jail_bail" ${disabledAttr} ${player.cash < GAME_RULES.jailBail ? 'disabled' : ''}`,
          'money_wing',
          'Thoát kẹt',
          `-${GAME_RULES.jailBail}`,
        );
        if (player.jailFreeCards.length > 0) {
          html += tileBtn('btn-success', `data-act="use_jail_card" ${disabledAttr}`, 'ticket', 'Dùng thẻ', 'FREE');
        }
      }
      html += buildSkillTileHtml();
      html += buildDeferredDebtTileHtml();
      html += tileBtn(
        'btn-outline',
        `id="btn-open-trade" type="button" ${disabledAttr} ${aliveOthers.length === 0 ? 'disabled' : ''}`,
        'trade',
        'Đổi đất',
      );
      html += tileBtn('btn-outline', `id="btn-open-assets" type="button" ${disabledAttr}`, 'bank', 'Thế chấp');
    } else if (state.phase === 'buy_decision' && state.pendingBuyTileIndex !== null) {
      const tile = getTile(state.pendingBuyTileIndex);
      if (isPurchasableTile(tile)) {
        const priceInfo = getEffectivePurchasePrice(state, player.id, tile.index);
        const lockedByDebt = Boolean(state.tacticsEnabled && player.deferredDebt !== null);
        const canBuy = !lockedByDebt && player.cash >= priceInfo.finalPrice;
        html += tileBtn(
          'btn-success action-tile-hero',
          `data-act="buy_property" ${disabledAttr} ${!canBuy ? 'disabled' : ''}`,
          'house',
          'Mua đất',
          `-${priceInfo.finalPrice}`,
          `Mua ${tile.name} (${priceInfo.finalPrice} tr)`,
        );
        html += tileBtn('btn-warning', `data-act="decline_property" ${disabledAttr}`, 'gavel', 'Đấu giá');
        html += buildSkillTileHtml();
      }
    } else if (state.phase === 'step_adjust') {
      html += `<div class="action-phase-icon-badge">${fluentImg('compass', 44)}<span>±1</span></div>`;
    } else if (state.phase === 'rent_decision') {
      html += `<div class="action-phase-icon-badge">${fluentImg('shield', 44)}<span>½</span></div>`;
    } else if (state.phase === 'tactic_choice') {
      html += `<div class="action-phase-icon-badge">${fluentImg('card', 44)}<span>1/3</span></div>`;
    } else if (state.phase === 'post_roll') {
      const aliveOthers = state.players.filter((p) => !p.bankrupt && p.id !== player.id);
      if (state.extraRollEarned) {
        html += tileBtn('btn-primary action-tile-hero', `data-act="roll_dice" ${disabledAttr}`, 'dice', 'Đổ tiếp', 'Space');
      } else {
        html += tileBtn('btn-success action-tile-hero', `data-act="end_turn" ${disabledAttr}`, 'arrow_right', 'Kết thúc');
      }
      html += buildSkillTileHtml();
      html += buildDeferredDebtTileHtml();
      html += tileBtn(
        'btn-outline',
        `id="btn-open-trade" type="button" ${disabledAttr} ${aliveOthers.length === 0 ? 'disabled' : ''}`,
        'trade',
        'Đổi đất',
      );
      html += tileBtn('btn-outline', `id="btn-open-assets" type="button" ${disabledAttr}`, 'bank', 'Thế chấp');
    } else if (state.phase === 'auction' && state.pendingAuction) {
      html += `<div class="action-phase-icon-badge">${fluentImg('gavel', 44)}</div>`;
    } else if (state.phase === 'debt' && state.pendingDebts.length > 0) {
      const debt = state.pendingDebts[0];
      html += `<div class="action-phase-icon-badge is-debt">${fluentImg('warn', 44)}<span>-${debt.amount}</span></div>`;
    } else if (state.phase === 'trade_response' && state.pendingTrade) {
      html += `<div class="action-phase-icon-badge">${fluentImg('trade', 44)}</div>`;
    }

    this.actionButtons.innerHTML = html;

    this.actionButtons.querySelector('#btn-open-trade')?.addEventListener('click', () => {
      this.openTradeModal(state, player.id);
    });
    this.actionButtons.querySelector('#btn-open-assets')?.addEventListener('click', () => {
      this.assetModalOpen = true;
      this.tradeModalOpen = false;
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });

    this.actionButtons.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act as GameAction['type'];
        if (act === 'use_active_skill') {
          this.skillConfirmOpen = true;
          this.modalRenderSignature = '';
          this.refreshCurrentModal();
        } else if (act === 'use_jail_card') {
          this.callbacks.onAction(player.id, { type: 'use_jail_card' });
        } else if (
          act === 'roll_dice' ||
          act === 'pay_jail_bail' ||
          act === 'buy_property' ||
          act === 'decline_property' ||
          act === 'accept_trade' ||
          act === 'reject_trade' ||
          act === 'pay_deferred_debt' ||
          act === 'end_turn'
        ) {
          this.callbacks.onAction(player.id, { type: act });
        }
      });
    });
  }

  private renderCardToast(cardId: string | null): void {
    if (!cardId) {
      this.toastHost.innerHTML = '';
      return;
    }
    const card = getCardById(cardId);
    const isFate = card.id.startsWith('fate_');
    const deckLabel = isFate ? 'KHÍ VẬN' : 'CƠ HỘI';
    const metric = this.extractCardMetric(card);
    const isNegative = metric.startsWith('-');
    const isPositive = metric.startsWith('+') || metric === 'FREE';

    this.toastHost.innerHTML = `
      <div
        class="card-toast card-toast-visual hud-interactive ${isFate ? 'fate' : ''}"
        style="left:${CARD_SLOT_RECT.x}px;top:${CARD_SLOT_RECT.y}px;width:${CARD_SLOT_RECT.w}px;height:${CARD_SLOT_RECT.h}px;"
        title="${escapeHtml(card.description)}"
      >
        <div class="card-toast-head">
          <span class="card-toast-badge">${isFate ? fluentImg('fate', 16) : fluentImg('chance', 16)} ${deckLabel}</span>
          <button class="btn btn-sm card-toast-close" id="btn-dismiss-card" type="button" title="Đóng">${svgIcon('close', 14)}</button>
        </div>
        <div class="card-toast-visual-body">
          <div class="card-toast-big-icon">${isFate ? fluentImg('fate', 54) : fluentImg('chance', 54)}</div>
          <div class="card-toast-visual-meta">
            ${metric ? `<div class="card-toast-big-metric ${isPositive ? 'is-gain' : isNegative ? 'is-loss' : ''}">${escapeHtml(metric)}</div>` : ''}
            <div class="card-toast-title">${escapeHtml(card.title)}</div>
          </div>
        </div>
      </div>
    `;
    this.toastHost.querySelector('#btn-dismiss-card')?.addEventListener('click', () => {
      this.callbacks.onDismissCard();
    });
  }

  private renderTileDrawer(
    state: GameState,
    decisionPlayerId: number | null,
    selectedTileIndex: number | null,
    busy: boolean,
  ): void {
    if (
      selectedTileIndex === null ||
      shouldHideTileDrawer({
        selectedTileIndex,
        phase: state.phase,
        hasBlockingOverlay:
          this.setupOpen ||
          this.pendingIntroChapterId !== null ||
          this.achievementsModalOpen ||
          this.assetModalOpen ||
          this.tradeModalOpen ||
          this.saveModalOpen,
      })
    ) {
      this.drawerHost.innerHTML = '';
      return;
    }

    const tile = getTile(selectedTileIndex);
    const headerColor = getTileColor(tile);
    const prop = state.properties[tile.index];
    const owner =
      prop && prop.ownerId !== null ? state.players.find((p) => p.id === prop.ownerId) ?? null : null;

    let bodyHtml = '';
    if (state.eventsEnabled && isPurchasableTile(tile)) {
      const evRentMult = getEventRentMultiplier(state, tile.index);
      const evBuildMult = isPropertyTile(tile) ? getEventBuildCostMultiplier(state) : 1;
      const evInfo = getActiveCityEventInfo(state);
      const notes: string[] = [];
      if (evRentMult !== 1) {
        const pct = Math.round((evRentMult - 1) * 100);
        notes.push(`tiền thuê ${pct > 0 ? `+${pct}%` : `${pct}%`}`);
      }
      if (evBuildMult !== 1) {
        const pct = Math.round((evBuildMult - 1) * 100);
        notes.push(`giá xây ${pct > 0 ? `+${pct}%` : `${pct}%`}`);
      }
      if (evInfo && notes.length > 0) {
        bodyHtml += `<div class="drawer-event-note">${iconForSymbol(evInfo.icon, 16)} <strong>${escapeHtml(evInfo.name)}</strong>: ${notes.join(', ')} (còn ${evInfo.remainingRounds} vòng).</div>`;
      }
    }

    if (tile.kind === 'property') {
      const group = PROPERTY_GROUPS[tile.group];
      const level = prop?.hasHotel ? 5 : prop?.houses ?? 0;
      bodyHtml += `
        <div style="display:flex;justify-content:space-between;font-weight:700;">
          <span>Nhóm: ${escapeHtml(group.name)} (${tile.group})</span>
          <span>Giá mua: ${tile.price} tr • Xây: ${tile.housePrice} tr</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-weight:700;">
          <span>Chủ sở hữu: ${owner ? escapeHtml(owner.name) : 'Ngân hàng'}</span>
          <span>${prop?.mortgaged ? `${svgIcon('dot_red', 15)} Đang thế chấp` : prop?.hasHotel ? `${svgIcon('hotel', 15)} 1 cao ốc` : `${svgIcon('house', 15)} ${prop?.houses ?? 0} nhà`}</span>
        </div>
        <table class="rent-table">
          <tr class="${level === 0 ? 'active-row' : ''}"><td>Đất trống (đủ nhóm ×2)</td><td>${tile.rents[0]} tr</td></tr>
          <tr class="${level === 1 ? 'active-row' : ''}"><td>1 căn nhà</td><td>${tile.rents[1]} tr</td></tr>
          <tr class="${level === 2 ? 'active-row' : ''}"><td>2 căn nhà</td><td>${tile.rents[2]} tr</td></tr>
          <tr class="${level === 3 ? 'active-row' : ''}"><td>3 căn nhà</td><td>${tile.rents[3]} tr</td></tr>
          <tr class="${level === 4 ? 'active-row' : ''}"><td>4 căn nhà</td><td>${tile.rents[4]} tr</td></tr>
          <tr class="${level === 5 ? 'active-row' : ''}"><td>1 cao ốc</td><td>${tile.rents[5]} tr</td></tr>
        </table>
      `;
    } else if (tile.kind === 'station') {
      bodyHtml += `
        <div style="display:flex;justify-content:space-between;font-weight:700;">
          <span>Bến / Ga / Sân bay</span>
          <span>Giá mua: ${tile.price} tr</span>
        </div>
        <div style="font-weight:700;">Chủ sở hữu: ${owner ? escapeHtml(owner.name) : 'Ngân hàng'} ${prop?.mortgaged ? `• ${svgIcon('dot_red', 15)} Đang thế chấp` : ''}</div>
        <table class="rent-table">
          <tr><td>Sở hữu 1 trạm</td><td>25 tr</td></tr>
          <tr><td>Sở hữu 2 trạm</td><td>50 tr</td></tr>
          <tr><td>Sở hữu 3 trạm</td><td>100 tr</td></tr>
          <tr><td>Sở hữu 4 trạm</td><td>200 tr</td></tr>
        </table>
      `;
    } else if (tile.kind === 'utility') {
      bodyHtml += `
        <div style="display:flex;justify-content:space-between;font-weight:700;">
          <span>Tiện ích thành phố</span>
          <span>Giá mua: ${tile.price} tr</span>
        </div>
        <div style="font-weight:700;">Chủ sở hữu: ${owner ? escapeHtml(owner.name) : 'Ngân hàng'} ${prop?.mortgaged ? `• ${svgIcon('dot_red', 15)} Đang thế chấp` : ''}</div>
        <p style="margin:4px 0;">Tiền thuê: tổng xúc xắc × 4. Có cả Điện lực và Cấp nước thì × 10.</p>
      `;
    } else if (tile.kind === 'tax') {
      bodyHtml += `<p style="margin:4px 0;font-weight:700;">Khi dừng tại ô này phải nộp ${tile.amount} triệu cho ngân hàng.</p>`;
    } else {
      bodyHtml += `<p style="margin:4px 0;">Ô đặc biệt: <strong>${escapeHtml(tile.name)}</strong>.</p>`;
    }

    // Nút quản lý nhanh nếu người đang tới lượt là chủ sở hữu ô này
    let manageHtml = '';
    if (
      !busy &&
      decisionPlayerId !== null &&
      isPurchasableTile(tile) &&
      prop?.ownerId === decisionPlayerId &&
      (state.phase === 'pre_roll' || state.phase === 'post_roll')
    ) {
      const btns: string[] = [];
      const hints: string[] = [];
      if (isPropertyTile(tile)) {
        const buildCheck = canBuildOnTile(state, decisionPlayerId, tile.index);
        if (buildCheck.ok) {
          const buildCost = getEffectiveBuildCost(state, decisionPlayerId, tile.index);
          const label = prop.houses >= GAME_RULES.maxHousesPerProperty ? 'Nâng cao ốc' : 'Xây +1 nhà';
          btns.push(
            `<button class="btn btn-success btn-sm" data-tile-act="build_house">${label} (-${buildCost} tr)</button>`,
          );
          hints.push(
            buildCost < tile.housePrice
              ? `Xây: mất ${buildCost} tr (giảm ${tile.housePrice - buildCost} tr nhờ kỹ năng), tăng tiền thuê.`
              : `Xây: mất ${buildCost} tr, tăng tiền thuê.`,
          );
        }
        const sellCheck = canSellBuildingOnTile(state, decisionPlayerId, tile.index);
        if (sellCheck.ok) {
          const refund = getSellBuildingRefund(tile.index);
          btns.push(
            `<button class="btn btn-warning btn-sm" data-tile-act="sell_building">Bán nhà (+${refund} tr)</button>`,
          );
          hints.push(`Bán nhà: nhận +${refund} tr, giảm tiền thuê.`);
        }
      }
      if (!prop.mortgaged && canMortgageTile(state, decisionPlayerId, tile.index).ok) {
        const mv = getMortgageValue(tile.index);
        const uv = getEffectiveUnmortgageCost(state, decisionPlayerId, tile.index);
        btns.push(
          `<button class="btn btn-danger btn-sm" data-tile-act="mortgage_property">Thế chấp (+${mv} tr)</button>`,
        );
        hints.push(`Thế chấp: nhận +${mv} tr, mất quyền thu thuê (chuộc lại -${uv} tr).`);
      }
      if (prop.mortgaged && canUnmortgageTile(state, decisionPlayerId, tile.index).ok) {
        const uv = getEffectiveUnmortgageCost(state, decisionPlayerId, tile.index);
        btns.push(
          `<button class="btn btn-primary btn-sm" data-tile-act="unmortgage_property">Chuộc lại (-${uv} tr)</button>`,
        );
        hints.push(
          uv === getMortgageValue(tile.index)
            ? `Chuộc lại: mất -${uv} tr (miễn lãi 10% nhờ kỹ năng), mở lại thu tiền thuê.`
            : `Chuộc lại: mất -${uv} tr, mở lại thu tiền thuê.`,
        );
      }
      if (btns.length > 0) {
        manageHtml = `
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">${btns.join('')}</div>
          ${hints.length > 0 ? `<div class="drawer-hint">${hints.map((h) => escapeHtml(h)).join('<br/>')}</div>` : ''}
        `;
      }
    }

    this.drawerHost.innerHTML = `
      <div class="tile-drawer hud-interactive">
        <div class="tile-drawer-header" style="background:${headerColor};">
          <span>#${tile.index} • ${escapeHtml(tile.name)}</span>
          <button class="btn btn-sm" id="btn-close-drawer" type="button" style="color:#0f172a;text-shadow:none;">Đóng</button>
        </div>
        <div class="tile-drawer-body">
          ${bodyHtml}
          ${manageHtml}
        </div>
      </div>
    `;

    this.drawerHost.querySelector('#btn-close-drawer')?.addEventListener('click', () => {
      this.callbacks.onSelectTile(null);
    });

    this.drawerHost.querySelectorAll<HTMLButtonElement>('[data-tile-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (decisionPlayerId === null) return;
        const type = btn.dataset.tileAct as
          | 'build_house'
          | 'sell_building'
          | 'mortgage_property'
          | 'unmortgage_property';
        this.callbacks.onAction(decisionPlayerId, { type, tileIndex: tile.index });
      });
    });
  }

  private refreshCurrentModal(): void {
    const ctx = this.lastRenderContext;
    if (!ctx) return;
    this.renderTileDrawer(ctx.state, ctx.decisionPlayerId, null, ctx.busy || ctx.isAiTurn);
    this.renderPhaseModals(ctx.state, ctx.decisionPlayerId, ctx.busy, ctx.isAiTurn);
  }

  private openTradeModal(state: GameState, fromPlayerId: number): void {
    const others = state.players.filter((p) => !p.bankrupt && p.id !== fromPlayerId);
    if (others.length === 0) return;
    this.tradeDraft = {
      fromPlayerId,
      toPlayerId: others[0].id,
      offerCash: 0,
      offerTileIndices: [],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [],
      requestJailCards: 0,
    };
    this.tradeModalOpen = true;
    this.tradeFeedback = null;
    this.assetModalOpen = false;
    this.skillConfirmOpen = false;
    this.bankruptcyConfirmOpen = false;
    this.modalRenderSignature = '';
    this.refreshCurrentModal();
  }

  private getSignedMoney(amount: number): string {
    const rounded = Math.round(amount);
    if (rounded > 0) return `+${rounded.toLocaleString('vi-VN')} tr`;
    if (rounded < 0) return `${rounded.toLocaleString('vi-VN')} tr`;
    return '0 tr';
  }

  private openSaveModal(
    fromSetup: boolean,
    initialFeedback: { kind: 'success' | 'error'; message: string } | null = null,
  ): void {
    this.saveModalOpen = true;
    this.saveModalFromSetup = fromSetup;
    this.saveModalFeedback = initialFeedback;
    this.assetModalOpen = false;
    this.tradeModalOpen = false;
    this.skillConfirmOpen = false;
    this.bankruptcyConfirmOpen = false;
    this.modalRenderSignature = 'save_modal';
    this.drawerHost.innerHTML = '';
    this.renderSaveModal();
  }

  private closeSaveModal(): void {
    const wasFromSetup = this.saveModalFromSetup;
    this.saveModalOpen = false;
    this.saveModalFromSetup = false;
    this.saveModalFeedback = null;
    this.modalRenderSignature = '';
    if (wasFromSetup) {
      this.setupOpen = true;
      this.modalRenderSignature = 'setup';
      this.renderSetupModalContents();
      return;
    }
    this.refreshCurrentModal();
    this.onSaveModalClosed?.();
  }

  private formatSaveTimestamp(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Không rõ thời gian';
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  private renderSaveModal(): void {
    const slots = this.callbacks.onListSaveSlots();
    const canSaveCurrent =
      !this.saveModalFromSetup &&
      this.lastRenderContext !== null &&
      this.lastRenderContext.state.phase !== 'game_over';

    const feedbackHtml = this.saveModalFeedback
      ? `<div class="save-feedback-banner save-fb-${this.saveModalFeedback.kind}">
          <span>${this.saveModalFeedback.kind === 'success' ? `${svgIcon('check_circle', 15)}` : `${svgIcon('warn', 15)}`} ${escapeHtml(this.saveModalFeedback.message)}</span>
        </div>`
      : '';

    const rowsHtml = slots
      .map((entry) => {
        const slotAttr = String(entry.slotId);
        if (entry.status === 'ready' && entry.save) {
          const sum = entry.save.summary;
          const ch = getCharacterConfigById(sum.humanCharacterId);
          const charSub = sum.humanName === ch.defaultName ? '' : ` (${escapeHtml(ch.defaultName)})`;
          return `
            <div class="save-slot-row is-ready ${entry.isAuto ? 'is-auto' : ''}">
              <div class="save-slot-left">
                <img class="save-slot-avatar" src="${this.catalogPortraits[ch.id] ?? ''}" alt="${escapeHtml(ch.defaultName)}" style="border-color:${ch.color};background:${ch.accentColor};" />
                <div class="save-slot-info">
                  <div class="save-slot-title-row">
                    <strong>${escapeHtml(entry.title)}</strong>
                    ${sum.campaignChapterId ? `<span class="save-badge badge-campaign">C${CAMPAIGN_CHAPTERS[sum.campaignChapterId].chapterNumber}</span>` : ''}
                    ${entry.isAuto ? '<span class="save-badge badge-auto">TỰ ĐỘNG</span>' : `<span class="save-badge">v${entry.save.version}</span>`}
                    <span class="save-slot-time">${escapeHtml(this.formatSaveTimestamp(entry.save.savedAt))}</span>
                  </div>
                  <div class="save-slot-meta">
                    <strong style="color:${ch.color};">${escapeHtml(sum.humanName)}</strong>${charSub} •
                    Vòng <strong>${sum.round}</strong>, Lượt <strong>${sum.turn}</strong> •
                    Tiền: <strong class="text-income">${formatMoney(sum.humanCash)}</strong> •
                    Tài sản: <strong>${formatMoney(sum.humanNetWorth)}</strong> •
                    Còn ${sum.aliveCount}/${sum.totalPlayers} người
                  </div>
                </div>
              </div>
              <div class="save-slot-actions">
                ${!entry.isAuto && canSaveCurrent ? `<button class="btn btn-warning btn-sm" data-save-write="${slotAttr}" type="button">${svgIcon('save', 15)} Lưu đè</button>` : ''}
                <button class="btn btn-primary btn-sm" data-save-load="${slotAttr}" type="button">${svgIcon('folder', 15)} Tải ván</button>
                <button class="btn btn-outline btn-sm" data-save-export="${slotAttr}" type="button" title="Xuất ô này thành bản lưu">${svgIcon('download', 15)} Xuất</button>
                <button class="btn btn-danger btn-sm" data-save-delete="${slotAttr}" type="button" title="Xóa ô lưu này">${svgIcon('trash', 15)}</button>
              </div>
            </div>
          `;
        }

        if (entry.status === 'corrupted') {
          return `
            <div class="save-slot-row is-corrupted">
              <div class="save-slot-left">
                <div class="save-slot-empty-icon">${svgIcon('warn', 15)}</div>
                <div class="save-slot-info">
                  <div class="save-slot-title-row">
                    <strong>${escapeHtml(entry.title)}</strong>
                    <span class="save-badge badge-corrupt">LỖI / CŨ</span>
                  </div>
                  <div class="save-slot-err">${escapeHtml(entry.error ?? 'Dữ liệu lưu bị hỏng hoặc không đúng phiên bản.')}</div>
                </div>
              </div>
              <div class="save-slot-actions">
                ${!entry.isAuto && canSaveCurrent ? `<button class="btn btn-warning btn-sm" data-save-write="${slotAttr}" type="button">${svgIcon('save', 15)} Lưu đè</button>` : ''}
                <button class="btn btn-danger btn-sm" data-save-delete="${slotAttr}" type="button">${svgIcon('trash', 15)} Xóa lỗi</button>
              </div>
            </div>
          `;
        }

        return `
          <div class="save-slot-row is-empty ${entry.isAuto ? 'is-auto' : ''}">
            <div class="save-slot-left">
              <div class="save-slot-empty-icon">${entry.isAuto ? `${svgIcon('refresh', 15)}` : `${svgIcon('folder', 15)}`}</div>
              <div class="save-slot-info">
                <div class="save-slot-title-row">
                  <strong>${escapeHtml(entry.title)}</strong>
                  <span class="save-badge badge-empty">TRỐNG</span>
                </div>
                <div class="save-slot-meta muted">${entry.isAuto ? 'Hệ thống sẽ tự lưu sau mỗi lượt chơi.' : 'Chưa có ván đấu nào trong ô này.'}</div>
              </div>
            </div>
            <div class="save-slot-actions">
              ${!entry.isAuto && canSaveCurrent ? `<button class="btn btn-success btn-sm" data-save-write="${slotAttr}" type="button">${svgIcon('save', 15)} Lưu vào đây</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl">
          <div class="dialog-header-row">
            <div>
              <h2 class="modal-title" style="text-align:left;">${svgIcon('save', 15)} Lưu &amp; Tải ván đấu</h2>
              <p class="modal-subtitle" style="text-align:left;margin:2px 0 0;">Lưu tự động sau mỗi lượt • 3 ô lưu trên máy • Xuất &amp; nhập bản lưu để sao lưu hoặc chơi máy khác</p>
            </div>
            <button class="btn btn-sm" id="btn-close-save-modal" type="button">${this.saveModalFromSetup ? '← Quay lại tạo ván' : 'Đóng'}</button>
          </div>

          ${feedbackHtml}

          <div class="save-slots-list">${rowsHtml}</div>

          <div class="save-file-bar">
            <div class="save-file-left">
              ${!this.saveModalFromSetup ? `<button class="btn btn-outline" id="btn-export-current-save" type="button">${svgIcon('download', 15)} Xuất bản lưu</button>` : ''}
              <button class="btn btn-primary" id="btn-trigger-import-save" type="button">${svgIcon('upload', 15)} Nhập bản lưu</button>
              <input id="input-import-save-file" type="file" accept=".json,application/json" class="hidden" />
            </div>
          </div>
        </div>
      </div>
    `;

    const parseSlotAttr = (val: string | undefined): SaveSlotId =>
      val === 'auto' ? 'auto' : (Number(val) as 1 | 2 | 3);

    this.modalHost.querySelector('#btn-close-save-modal')?.addEventListener('click', () => {
      this.closeSaveModal();
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-save-write]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotId = Number(btn.dataset.saveWrite) as 1 | 2 | 3;
        const res = this.callbacks.onSaveToSlot(slotId);
        this.saveModalFeedback = res.ok
          ? { kind: 'success', message: `Đã lưu ván đấu vào Ô lưu ${slotId}.` }
          : { kind: 'error', message: res.error };
        this.renderSaveModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-save-load]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotId = parseSlotAttr(btn.dataset.saveLoad);
        const res = this.callbacks.onLoadFromSlot(slotId);
        if (!res.ok) {
          this.saveModalFeedback = { kind: 'error', message: res.error };
          this.renderSaveModal();
        }
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-save-export]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotId = parseSlotAttr(btn.dataset.saveExport);
        const res = this.callbacks.onExportSlotSave(slotId);
        this.saveModalFeedback = res.ok
          ? { kind: 'success', message: 'Đã xuất bản lưu về máy.' }
          : { kind: 'error', message: res.error };
        this.renderSaveModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-save-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotId = parseSlotAttr(btn.dataset.saveDelete);
        const res = this.callbacks.onDeleteSaveSlot(slotId);
        this.saveModalFeedback = res.ok
          ? {
              kind: 'success',
              message: `Đã xóa dữ liệu ở ${slotId === 'auto' ? 'ô Tự động lưu' : `Ô lưu ${slotId}`}.`,
            }
          : { kind: 'error', message: res.error };
        this.renderSaveModal();
      });
    });

    this.modalHost.querySelector('#btn-export-current-save')?.addEventListener('click', () => {
      const res = this.callbacks.onExportCurrentSave();
      this.saveModalFeedback = res.ok
        ? { kind: 'success', message: 'Đã xuất bản lưu ván đang chơi về máy.' }
        : { kind: 'error', message: res.error };
      this.renderSaveModal();
    });

    const fileInput = this.modalHost.querySelector<HTMLInputElement>('#input-import-save-file');
    this.modalHost.querySelector('#btn-trigger-import-save')?.addEventListener('click', () => {
      fileInput?.click();
    });
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const res = await this.callbacks.onImportSaveFile(file);
      if (!res.ok) {
        this.saveModalFeedback = { kind: 'error', message: res.error };
        this.renderSaveModal();
      }
    });
  }

  private renderPhaseModals(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
    isAiTurn: boolean,
  ): void {
    if (this.achievementsModalOpen) {
      if (this.modalRenderSignature === 'achievements_modal' && this.modalHost.innerHTML !== '') return;
      this.modalRenderSignature = 'achievements_modal';
      this.renderAchievementsModal();
      return;
    }

    if (this.saveModalOpen) {
      if (this.modalRenderSignature === 'save_modal' && this.modalHost.innerHTML !== '') return;
      this.modalRenderSignature = 'save_modal';
      this.renderSaveModal();
      return;
    }

    if (state.phase === 'game_over') {
      const outcomeKey = state.campaign ? `${state.campaign.chapterId}:${state.campaign.outcome}:${this.lastNewlyUnlockedChapterId ?? ''}` : 'free';
      const sig = `game_over:${state.winnerId}:${state.turn}:${outcomeKey}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderGameOverModal(state);
      return;
    }

    if (state.phase === 'step_adjust' && state.pendingStepAdjust) {
      const p = state.pendingStepAdjust;
      const sig = `step_adjust:${state.turn}:${p.playerId}:${p.dice[0]}:${p.dice[1]}:${p.baseSteps}:${busy}:${isAiTurn}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderStepAdjustModal(state, busy, isAiTurn);
      return;
    }

    if (state.phase === 'rent_decision' && state.pendingRentDecision) {
      const p = state.pendingRentDecision;
      const sig = `rent_decision:${state.turn}:${p.payerId}:${p.tileIndex}:${p.fullRent}:${p.halfRent}:${busy}:${isAiTurn}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderRentDecisionModal(state, busy, isAiTurn);
      return;
    }

    if (state.phase === 'tactic_choice' && state.pendingTacticOffer) {
      // Đợi quân cờ đáp và chữ +200 ở ô Xuất phát hiển thị xong rồi mới mở modal
      if (busy) return;
      const p = state.pendingTacticOffer;
      const holder = state.players.find((pl) => pl.id === p.playerId);
      const sig = `tactic_choice:${state.turn}:${p.playerId}:${holder?.tacticCards.join(',') ?? ''}:${busy}:${isAiTurn}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderTacticChoiceModal(state, busy, isAiTurn);
      return;
    }

    if (state.phase === 'auction' && state.pendingAuction) {
      const auction = state.pendingAuction;
      const auctionKey = `${auction.tileIndex}:${auction.highestBid}:${auction.highestBidderId}:${auction.activeBidderIds.join(',')}`;
      if (auctionKey !== this.lastAuctionKey) {
        this.customBidAmount = null;
        this.lastAuctionKey = auctionKey;
      }
      const auctionSpeechKey = state.players.map((p) => this.lastSpeechMap[p.id]?.text ?? '').join('|');
      const sig = `auction:${auctionKey}:${decisionPlayerId}:${busy}:${isAiTurn}:${this.customBidAmount ?? ''}:${auctionSpeechKey}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderAuctionModal(state, decisionPlayerId, busy, isAiTurn);
      return;
    }

    this.lastAuctionKey = null;

    if (state.phase === 'trade_response' && state.pendingTrade) {
      const offer = state.pendingTrade.offer;
      const sig = `trade_resp:${state.turn}:${offer.fromPlayerId}:${offer.toPlayerId}:${offer.offerCash}:${offer.requestCash}:${offer.offerTileIndices.join(',')}:${offer.requestTileIndices.join(',')}:${offer.offerJailCards}:${offer.requestJailCards}:${busy}:${isAiTurn}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderTradeResponseModal(state, busy, isAiTurn);
      return;
    }

    if (state.phase === 'debt' && state.pendingDebts.length > 0) {
      const debt = state.pendingDebts[0];
      const debtor = state.players.find((p) => p.id === debt.debtorId);
      if (debtor && this.tradeModalOpen && this.tradeDraft && !isAiTurn) {
        const sig = `trade_draft:debt:${JSON.stringify(this.tradeDraft)}:${debtor.cash}:${state.pendingDebts.length}:${busy}`;
        if (sig === this.modalRenderSignature) return;
        this.modalRenderSignature = sig;
        this.renderTradeProposalModal(state, debtor.id, busy, true);
        return;
      }
      if (debtor && this.bankruptcyConfirmOpen && !isAiTurn) {
        const sig = `bankrupt_confirm:${debt.debtorId}:${debt.creditorId}:${debt.amount}:${debtor.cash}:${state.pendingDebts.length}:${busy}`;
        if (sig === this.modalRenderSignature) return;
        this.modalRenderSignature = sig;
        this.renderBankruptcyConfirmModal(state, debtor.id, debt, busy);
        return;
      }
      const sig = `debt:${debt.debtorId}:${debt.creditorId}:${debt.amount}:${debt.reason}:${debtor?.cash ?? 0}:${state.pendingDebts.length}:${state.log.length}:${busy}:${isAiTurn}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderDebtModal(state, decisionPlayerId, busy, isAiTurn);
      return;
    }

    if (
      (state.phase === 'pre_roll' || state.phase === 'post_roll' || state.phase === 'buy_decision') &&
      decisionPlayerId !== null &&
      !isAiTurn &&
      this.skillConfirmOpen
    ) {
      const sig = `skill_confirm:${decisionPlayerId}:${state.phase}:${state.pendingBuyTileIndex ?? -1}:${state.players[decisionPlayerId]?.position ?? 0}:${busy}`;
      if (sig === this.modalRenderSignature) return;
      this.modalRenderSignature = sig;
      this.renderSkillConfirmModal(state, decisionPlayerId, busy);
      return;
    }

    if (
      (state.phase === 'pre_roll' || state.phase === 'post_roll') &&
      decisionPlayerId !== null &&
      !isAiTurn
    ) {
      if (this.tradeModalOpen && this.tradeDraft) {
        const fbKey = this.tradeFeedback ? `${this.tradeFeedback.partnerId}:${this.tradeFeedback.closeness}:${this.tradeFeedback.quote}` : '';
        const sig = `trade_draft:${state.phase}:${JSON.stringify(this.tradeDraft)}:${state.players.map((p) => p.cash).join(',')}:${fbKey}:${busy}`;
        if (sig === this.modalRenderSignature) return;
        this.modalRenderSignature = sig;
        this.renderTradeProposalModal(state, decisionPlayerId, busy, false);
        return;
      }
      if (this.assetModalOpen) {
        const sig = `assets:${decisionPlayerId}:${state.players[decisionPlayerId]?.cash ?? 0}:${state.log.length}:${busy}`;
        if (sig === this.modalRenderSignature) return;
        this.modalRenderSignature = sig;
        this.renderAssetModal(state, decisionPlayerId, busy);
        return;
      }
    }

    this.customBidAmount = null;
    if (shouldClearModalHost(this.modalRenderSignature, this.modalHost.innerHTML !== '')) {
      this.modalRenderSignature = '';
      this.modalHost.innerHTML = '';
    }
  }

  private renderAuctionModal(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
    isAiTurn: boolean,
  ): void {
    const vm = buildAuctionViewModel(state, decisionPlayerId, this.customBidAmount);
    if (!vm) return;

    const bidder =
      decisionPlayerId !== null ? state.players.find((p) => p.id === decisionPlayerId) ?? null : null;
    const bidderColor = bidder ? this.characters[bidder.id]?.color ?? '#1E293B' : '#1E293B';
    const disabledControls = busy || isAiTurn || !bidder;
    const cannotAffordMin = !bidder || bidder.cash < vm.minBid;
    const canPlaceBid = !disabledControls && vm.canAffordBid;

    const participantsHtml = vm.participants
      .map((p) => {
        const ch = this.characters[p.playerId] ?? this.characters[0];
        let badgeHtml = '<span class="auction-role role-waiting">Chờ lượt</span>';
        let cardClass = '';
        if (p.role === 'bidding') {
          badgeHtml = '<span class="auction-role role-bidding">ĐANG RA GIÁ</span>';
          cardClass = 'is-bidding';
        } else if (p.role === 'leader') {
          badgeHtml = `<span class="auction-role role-leader">DẪN ĐẦU: ${vm.highestBid} tr</span>`;
          cardClass = 'is-leader';
        } else if (p.role === 'passed') {
          badgeHtml = '<span class="auction-role role-passed">Đã bỏ lượt</span>';
          cardClass = 'is-passed';
        } else if (p.role === 'bankrupt') {
          badgeHtml = '<span class="auction-role role-bankrupt">Phá sản</span>';
          cardClass = 'is-passed';
        }
        const pSpeech = this.lastSpeechMap[p.playerId]?.text;
        const pSpeechHtml = pSpeech
          ? `<div class="auction-p-speech">“${escapeHtml(pSpeech)}”</div>`
          : '';
        return `
          <div class="auction-participant ${cardClass}">
            <img src="${this.avatarUris[p.playerId]}" alt="${escapeHtml(p.name)}" style="border-color:${ch.color};background:${ch.accentColor};" />
            <div class="auction-p-info">
              <div class="auction-p-name" style="color:${ch.color};">${escapeHtml(p.name)}</div>
              <div class="auction-p-cash">Tiền mặt: ${formatMoney(p.cash)}</div>
              ${badgeHtml}
              ${pSpeechHtml}
            </div>
          </div>
        `;
      })
      .join('');

    const historyHtml =
      vm.history.length === 0
        ? '<div class="mini-empty">Chưa có lượt trả giá nào.</div>'
        : vm.history
            .slice(-6)
            .reverse()
            .map((h) => {
              const color =
                h.actorId !== null ? this.characters[h.actorId]?.color ?? '#1E293B' : '#64748B';
              if (h.kind === 'bid') {
                return `<div class="auction-hist-row hist-bid"><strong style="color:${color};">${escapeHtml(h.actorName)}</strong> trả giá <strong>${h.amount} tr</strong></div>`;
              }
              if (h.kind === 'pass') {
                return `<div class="auction-hist-row hist-pass"><strong style="color:${color};">${escapeHtml(h.actorName)}</strong> đã bỏ lượt</div>`;
              }
              return `<div class="auction-hist-row hist-start">${escapeHtml(h.message)}</div>`;
            })
            .join('');

    const diffText =
      vm.priceDiffVsListed < 0
        ? `<span class="text-income">rẻ hơn giá gốc ${Math.abs(vm.priceDiffVsListed)} tr</span>`
        : vm.priceDiffVsListed > 0
          ? `<span class="text-expense">cao hơn giá gốc +${vm.priceDiffVsListed} tr</span>`
          : `<span>bằng đúng giá niêm yết</span>`;

    const groupBadge = vm.completesGroup
      ? `<span class="impact-pill impact-good">${svgIcon('sparkle', 15)} Thắng ô này sẽ ĐỦ NHÓM ${vm.groupId ?? ''}!</span>`
      : vm.totalInGroup > 0
        ? `<span class="impact-pill impact-neutral">Nhóm hiện có: ${vm.ownedInGroup}/${vm.totalInGroup} ô</span>`
        : '';

    const bidErrorHtml =
      !isAiTurn && bidder && !vm.canAffordBid
        ? `<div class="inline-warning">${svgIcon('warn', 15)} ${cannotAffordMin ? `Bạn chỉ có ${formatMoney(bidder.cash)}, không đủ mức tối thiểu ${vm.minBid} tr.` : `Giá đặt ${vm.previewBid} tr vượt quá tiền mặt ${formatMoney(bidder.cash)}.`}</div>`
        : '';

    const footerAreaHtml = isAiTurn
      ? `<div class="ai-wait-banner">${svgIcon('robot', 15)} Đang chờ <strong style="color:${bidderColor};">${escapeHtml(bidder?.name ?? 'AI')}</strong> quyết định trả giá hoặc bỏ lượt...</div>`
      : `
        <div class="bid-controls">
          <div class="bid-input-group">
            <label for="auction-bid-input">Mức giá bạn đặt (tối thiểu ${vm.minBid} tr):</label>
            <div class="bid-input-row">
              <input
                id="auction-bid-input"
                class="text-input bid-number-input"
                type="number"
                min="${vm.minBid}"
                max="${Math.max(vm.minBid, bidder?.cash ?? vm.minBid)}"
                value="${vm.previewBid}"
              />
              <button class="btn btn-sm" data-set-min="${vm.minBid}" type="button">Tối thiểu</button>
              <button class="btn btn-sm" data-add="10" type="button">+10</button>
              <button class="btn btn-sm" data-add="20" type="button">+20</button>
              <button class="btn btn-sm" data-add="50" type="button">+50</button>
              <button class="btn btn-sm" data-add="100" type="button">+100</button>
            </div>
          </div>
          <div id="auction-bid-error-slot">${bidErrorHtml}</div>
          <div class="impact-grid">
            <div class="impact-box impact-gain">
              <div class="impact-title" id="auction-gain-title">Nếu bạn thắng ở mức ${vm.previewBid} tr — ĐƯỢC</div>
              <div class="impact-main" id="auction-gain-main">Sở hữu <strong>${escapeHtml(vm.tileName)}</strong> (${diffText})</div>
              <div class="impact-sub">${groupBadge}</div>
            </div>
            <div class="impact-box impact-loss">
              <div class="impact-title" id="auction-loss-title">Nếu bạn thắng ở mức ${vm.previewBid} tr — MẤT</div>
              <div class="impact-main" id="auction-loss-main">Trừ <strong class="text-expense">${vm.previewBid} tr</strong> tiền mặt</div>
              <div class="impact-sub" id="auction-loss-sub">${
                vm.cashAfterBid >= 0
                  ? `Còn lại: <strong>${formatMoney(vm.cashAfterBid)}</strong> (từ ${formatMoney(bidder?.cash ?? 0)})`
                  : `<span class="text-expense">Thiếu <strong>${formatMoney(Math.abs(vm.cashAfterBid))}</strong> (chỉ có ${formatMoney(bidder?.cash ?? 0)})</span>`
              }</div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn btn-success btn-lg" id="btn-place-bid" type="button" ${canPlaceBid ? '' : 'disabled'}>${svgIcon('gavel', 15)} Trả giá ${vm.previewBid} tr</button>
            <button class="btn btn-danger btn-lg" id="btn-pass-bid" type="button" ${disabledControls ? 'disabled' : ''}>Bỏ lượt (không mất tiền)</button>
          </div>
        </div>
      `;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl dialog-v2 dialog-auction">
          <div class="dialog-v2-head head-auction">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${svgIcon('gavel', 32)}</div>
              <div>
                <div class="dialog-banner-eyebrow">
                  ${vm.isBankruptcyAuction ? `ĐẤU GIÁ PHÁ SẢN${vm.remainingQueueCount > 0 ? ` • còn ${vm.remainingQueueCount}` : ''}` : 'ĐẤU GIÁ'} • ${escapeHtml(vm.groupLabel)}
                </div>
                <h2 class="dialog-banner-title">${escapeHtml(vm.tileName)}</h2>
              </div>
            </div>
            <div class="dialog-v2-price-chip">
              <span>Giá gốc</span>
              <strong>${formatMoney(vm.listedPrice)}</strong>
            </div>
          </div>

          <div class="auction-meta-strip">
            <div class="auction-meta-box">
              <span class="meta-label">Cao nhất</span>
              <strong class="meta-value">${vm.highestBid > 0 ? formatMoney(vm.highestBid) : '—'}</strong>
              <span class="meta-sub">${vm.highestBidderName ? escapeHtml(vm.highestBidderName) : 'Từ 1 tr'}</span>
            </div>
            <div class="auction-meta-box">
              <span class="meta-label">Đang trả</span>
              <strong class="meta-value" style="color:${bidderColor};">${bidder ? escapeHtml(bidder.name) : '—'}</strong>
              <span class="meta-sub">${fluentImg('coin', 14)} ${bidder ? formatMoney(bidder.cash) : '0 tr'}</span>
            </div>
            <div class="auction-meta-box meta-box-wide">
              <span class="meta-label">Tiền thuê</span>
              <span class="meta-desc">${escapeHtml(vm.baseRentLabel)}</span>
            </div>
          </div>

          <div class="auction-participants-grid">${participantsHtml}</div>

          <div class="auction-history-box auction-history-compact">
            <div class="auction-history-list auction-history-chips">${historyHtml}</div>
          </div>

          ${footerAreaHtml}
        </div>
      </div>
    `;

    const input = this.modalHost.querySelector<HTMLInputElement>('#auction-bid-input');
    // Cập nhật tại chỗ (KHÔNG thay innerHTML) để tránh nuốt cú click đầu tiên khi ô nhập nhả focus!
    const updateBidPreviewInPlace = (rawVal: number, syncInput = false) => {
      if (!bidder) return;
      const check = computeAuctionBidValidation(vm.minBid, vm.listedPrice, bidder.cash, rawVal);
      this.customBidAmount = check.bid;
      if (syncInput && input) {
        input.value = String(check.bid);
      }
      const placeBtn = this.modalHost.querySelector<HTMLButtonElement>('#btn-place-bid');
      if (placeBtn) {
        placeBtn.disabled = !check.valid;
        placeBtn.innerHTML = `${svgIcon('gavel', 16)} Trả giá ${check.bid} tr`;
      }
      const errSlot = this.modalHost.querySelector('#auction-bid-error-slot');
      if (errSlot) {
        errSlot.innerHTML = check.errorText
          ? `<div class="inline-warning">${svgIcon('warn', 15)} ${escapeHtml(check.errorText)}</div>`
          : '';
      }
      const gainTitle = this.modalHost.querySelector('#auction-gain-title');
      if (gainTitle) gainTitle.textContent = `Nếu bạn thắng ở mức ${check.bid} tr — ĐƯỢC`;
      const gainMain = this.modalHost.querySelector('#auction-gain-main');
      if (gainMain) {
        const diffHtml =
          check.priceDiff < 0
            ? `<span class="text-income">rẻ hơn giá gốc ${Math.abs(check.priceDiff)} tr</span>`
            : check.priceDiff > 0
              ? `<span class="text-expense">cao hơn giá gốc +${check.priceDiff} tr</span>`
              : `<span>bằng đúng giá niêm yết</span>`;
        gainMain.innerHTML = `Sở hữu <strong>${escapeHtml(vm.tileName)}</strong> (${diffHtml})`;
      }
      const lossTitle = this.modalHost.querySelector('#auction-loss-title');
      if (lossTitle) lossTitle.textContent = `Nếu bạn thắng ở mức ${check.bid} tr — MẤT`;
      const lossMain = this.modalHost.querySelector('#auction-loss-main');
      if (lossMain) lossMain.innerHTML = `Trừ <strong class="text-expense">${check.bid} tr</strong> tiền mặt`;
      const lossSub = this.modalHost.querySelector('#auction-loss-sub');
      if (lossSub) {
        lossSub.innerHTML =
          check.cashAfter >= 0
            ? `Còn lại: <strong>${formatMoney(check.cashAfter)}</strong> (từ ${formatMoney(bidder.cash)})`
            : `<span class="text-expense">Thiếu <strong>${formatMoney(Math.abs(check.cashAfter))}</strong> (chỉ có ${formatMoney(bidder.cash)})</span>`;
      }
    };

    input?.addEventListener('input', () => {
      updateBidPreviewInPlace(Number(input.value), false);
    });
    input?.addEventListener('change', () => {
      const val = Number(input.value);
      if (Number.isFinite(val)) updateBidPreviewInPlace(val, false);
    });

    this.modalHost.querySelector<HTMLButtonElement>('[data-set-min]')?.addEventListener('click', () => {
      updateBidPreviewInPlace(vm.minBid, true);
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const add = Number(btn.dataset.add);
        const cap = bidder ? Math.max(vm.minBid, bidder.cash) : vm.minBid;
        const base = Number(input?.value || vm.minBid);
        updateBidPreviewInPlace(Math.min(cap, Math.max(vm.minBid, base + add)), true);
      });
    });

    this.modalHost.querySelector('#btn-place-bid')?.addEventListener('click', () => {
      if (!bidder) return;
      const amount = Math.floor(Number(input?.value ?? vm.previewBid));
      this.customBidAmount = null;
      this.callbacks.onAction(bidder.id, { type: 'place_bid', amount });
    });

    this.modalHost.querySelector('#btn-pass-bid')?.addEventListener('click', () => {
      if (!bidder) return;
      this.customBidAmount = null;
      this.callbacks.onAction(bidder.id, { type: 'pass_bid' });
    });
  }

  private renderTradeProposalModal(
    state: GameState,
    fromPlayerId: number,
    busy: boolean,
    fromDebt: boolean,
  ): void {
    const others = state.players.filter((p) => !p.bankrupt && p.id !== fromPlayerId);
    if (!this.tradeDraft || !others.some((o) => o.id === this.tradeDraft!.toPlayerId)) {
      if (others.length === 0) {
        this.tradeModalOpen = false;
        this.modalHost.innerHTML = '';
        return;
      }
      this.tradeDraft = {
        fromPlayerId,
        toPlayerId: others[0].id,
        offerCash: 0,
        offerTileIndices: [],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [],
        requestJailCards: 0,
      };
    }

    const draft = this.tradeDraft;
    const fromPlayer = state.players.find((p) => p.id === fromPlayerId)!;
    const toPlayer = state.players.find((p) => p.id === draft.toPlayerId)!;
    const preview = buildTradePreview(state, draft);

    const partnerTabsHtml = others
      .map((p) => {
        const ch = this.characters[p.id] ?? this.characters[0];
        const count = BOARD_TILES.filter(
          (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === p.id,
        ).length;
        const selected = p.id === toPlayer.id;
        return `
          <button type="button" class="trade-partner-btn ${selected ? 'selected' : ''}" data-partner-id="${p.id}">
            <img src="${this.avatarUris[p.id]}" alt="${escapeHtml(p.name)}" style="border-color:${ch.color};background:${ch.accentColor};" />
            <div class="partner-meta">
              <strong style="color:${ch.color};">${escapeHtml(p.name)}</strong>
              <span>${formatMoney(p.cash)} • ${count} ô</span>
            </div>
          </button>
        `;
      })
      .join('');

    const renderTilePicker = (ownerId: number, side: 'offer' | 'request', selectedIds: number[]) => {
      const tiles = BOARD_TILES.filter(
        (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === ownerId,
      );
      if (tiles.length === 0) {
        return '<div class="mini-empty">Chưa có bất động sản nào để đổi.</div>';
      }
      return tiles
        .map((t) => {
          if (!isPurchasableTile(t)) return '';
          const prop = state.properties[t.index];
          const checked = selectedIds.includes(t.index);
          const color = getTileAccentColor(t.index);
          const hasGroupHouse = isPropertyTile(t) && BOARD_TILES.some(
            (gt) =>
              isPropertyTile(gt) &&
              gt.group === t.group &&
              ((state.properties[gt.index]?.houses ?? 0) > 0 || state.properties[gt.index]?.hasHotel),
          );
          const lockLabel = hasGroupHouse && isPropertyTile(t)
            ? `<span class="lock-reason">${fluentImg('lock', 12)} ${t.group}</span>`
            : '';
          return `
            <label class="trade-tile-row ${checked ? 'checked' : ''} ${hasGroupHouse ? 'locked' : ''}">
              <input
                type="checkbox"
                data-trade-side="${side}"
                data-trade-tile="${t.index}"
                ${checked ? 'checked' : ''}
                ${hasGroupHouse ? 'disabled' : ''}
              />
              <span class="prop-dot" style="background:${color};"></span>
              <span class="trade-tile-name">${escapeHtml(t.name)}</span>
              ${prop.mortgaged ? '<span class="mini-badge badge-mort">Thế chấp</span>' : ''}
              ${lockLabel}
              <span class="trade-tile-price">${prop.mortgaged ? getMortgageValue(t.index) : t.price} tr</span>
            </label>
          `;
        })
        .join('');
    };

    const formatSideList = (tiles: { name: string; mortgaged: boolean }[], cash: number, cards: number) => {
      const parts: string[] = [];
      if (tiles.length > 0) {
        parts.push(tiles.map((t) => `${t.name}${t.mortgaged ? ' (TC)' : ''}`).join(', '));
      }
      if (cash > 0) parts.push(`${formatMoney(cash)}`);
      if (cards > 0) parts.push(`${cards} thẻ thoát kẹt`);
      return parts.length > 0 ? parts.join(' + ') : 'Không có gì';
    };

    const fromCh = this.characters[fromPlayer.id] ?? this.characters[0];
    const toCh = this.characters[toPlayer.id] ?? this.characters[0];

    const fromGroupBonus =
      preview.from.completesGroups.length > 0
        ? `<span class="impact-pill impact-good">${svgIcon('sparkle', 15)} Bạn đủ nhóm ${preview.from.completesGroups.join(', ')}!</span>`
        : '';
    const toGroupBonus =
      preview.to.completesGroups.length > 0
        ? `<span class="impact-pill impact-warn">${svgIcon('warn', 15)} ${escapeHtml(toPlayer.name)} đủ nhóm ${preview.to.completesGroups.join(', ')}</span>`
        : '';

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl dialog-v2 dialog-trade">
          <div class="dialog-v2-head head-trade">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${fluentImg('trade', 34)}</div>
              <div>
                <div class="dialog-banner-eyebrow">GIAO DỊCH</div>
                <h2 class="dialog-banner-title">Đổi đất &amp; tiền</h2>
              </div>
            </div>
            <button class="btn btn-sm btn-outline" id="btn-close-trade" type="button">${fromDebt ? '← Xử lý nợ' : 'Đóng'}</button>
          </div>

          <div class="trade-partners-row">
            <span class="trade-partners-label">Đổi với:</span>
            ${partnerTabsHtml}
          </div>

          ${
            this.tradeFeedback
              ? `<div class="trade-feedback-banner feedback-${this.tradeFeedback.closeness}">
                  <span class="feedback-badge">${this.tradeFeedback.closeness === 'close' ? 'GẦN ĐƯỢC' : 'CÒN XA'}</span>
                  <div class="feedback-body">
                    <strong>${escapeHtml(this.tradeFeedback.partnerName)}:</strong> “${escapeHtml(this.tradeFeedback.quote)}”
                    <div class="feedback-hint">${escapeHtml(this.tradeFeedback.hint)}</div>
                  </div>
                </div>`
              : ''
          }

          <div class="trade-columns">
            <div class="trade-col trade-col-give">
              <div class="trade-col-head">
                <strong style="color:${fromCh.color};">BẠN ĐƯA RA (MẤT)</strong>
                <span>${escapeHtml(fromPlayer.name)} • Tiền: ${formatMoney(fromPlayer.cash)}</span>
              </div>
              <div class="trade-cash-box">
                <label for="trade-offer-cash">Tiền đưa ra (triệu):</label>
                <div class="trade-cash-row">
                  <input id="trade-offer-cash" class="text-input" type="number" min="0" max="${fromPlayer.cash}" value="${draft.offerCash}" />
                  <button class="btn btn-sm" data-cash-set="offer:0" type="button">0</button>
                  <button class="btn btn-sm" data-cash-add="offer:50" type="button">+50</button>
                  <button class="btn btn-sm" data-cash-add="offer:100" type="button">+100</button>
                  <button class="btn btn-sm" data-cash-set="offer:${fromPlayer.cash}" type="button">Tối đa</button>
                </div>
              </div>
              ${
                fromPlayer.jailFreeCards.length > 0
                  ? `<div class="trade-card-row">
                      <span>${svgIcon('ticket', 15)} Thẻ thoát kẹt (có ${fromPlayer.jailFreeCards.length}):</span>
                      <select id="trade-offer-cards" class="setup-ai-select">
                        ${Array.from({ length: fromPlayer.jailFreeCards.length + 1 }, (_, n) => `<option value="${n}" ${n === draft.offerJailCards ? 'selected' : ''}>${n} thẻ</option>`).join('')}
                      </select>
                    </div>`
                  : ''
              }
              <div class="trade-tiles-list">${renderTilePicker(fromPlayer.id, 'offer', draft.offerTileIndices)}</div>
            </div>

            <div class="trade-col trade-col-get">
              <div class="trade-col-head">
                <strong style="color:${toCh.color};">BẠN NHẬN VỀ (ĐƯỢC)</strong>
                <span>${escapeHtml(toPlayer.name)} • Tiền: ${formatMoney(toPlayer.cash)}</span>
              </div>
              <div class="trade-cash-box">
                <label for="trade-request-cash">Tiền yêu cầu (triệu):</label>
                <div class="trade-cash-row">
                  <input id="trade-request-cash" class="text-input" type="number" min="0" max="${toPlayer.cash}" value="${draft.requestCash}" />
                  <button class="btn btn-sm" data-cash-set="request:0" type="button">0</button>
                  <button class="btn btn-sm" data-cash-add="request:50" type="button">+50</button>
                  <button class="btn btn-sm" data-cash-add="request:100" type="button">+100</button>
                  <button class="btn btn-sm" data-cash-set="request:${toPlayer.cash}" type="button">Tối đa</button>
                </div>
              </div>
              ${
                toPlayer.jailFreeCards.length > 0
                  ? `<div class="trade-card-row">
                      <span>${svgIcon('ticket', 15)} Thẻ thoát kẹt (có ${toPlayer.jailFreeCards.length}):</span>
                      <select id="trade-request-cards" class="setup-ai-select">
                        ${Array.from({ length: toPlayer.jailFreeCards.length + 1 }, (_, n) => `<option value="${n}" ${n === draft.requestJailCards ? 'selected' : ''}>${n} thẻ</option>`).join('')}
                      </select>
                    </div>`
                  : ''
              }
              <div class="trade-tiles-list">${renderTilePicker(toPlayer.id, 'request', draft.requestTileIndices)}</div>
            </div>
          </div>

          <div class="impact-grid">
            <div class="impact-box impact-loss">
              <div class="impact-title">Tóm tắt bạn MẤT</div>
              <div class="impact-main" id="trade-loss-main">${escapeHtml(formatSideList(preview.from.giveTiles, preview.from.giveCash, preview.from.giveJailCards))}</div>
              <div class="impact-sub">Giá trị quy đổi: <strong id="trade-loss-eq">${formatMoney(preview.from.giveEquityTotal)}</strong> ${toGroupBonus}</div>
            </div>
            <div class="impact-box impact-gain">
              <div class="impact-title">Tóm tắt bạn ĐƯỢC</div>
              <div class="impact-main" id="trade-gain-main">${escapeHtml(formatSideList(preview.from.receiveTiles, preview.from.receiveCash, preview.from.receiveJailCards))}</div>
              <div class="impact-sub">Giá trị quy đổi: <strong id="trade-gain-eq">${formatMoney(preview.from.receiveEquityTotal)}</strong> ${fromGroupBonus}</div>
            </div>
          </div>

          <div class="trade-summary-strip" id="trade-summary-strip">
            <span>Tiền mặt của bạn: <strong>${formatMoney(preview.from.cashBefore)} → ${formatMoney(preview.from.cashAfter)}</strong> (<span class="${preview.from.netCashDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(preview.from.netCashDelta)}</span>)</span>
            <span>Chênh lệch tài sản quy đổi: <strong class="${preview.from.netWorthDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(preview.from.netWorthDelta)}</strong> <small>(đất thế chấp tính 50%)</small></span>
          </div>

          <div id="trade-validation-slot">${!preview.validation.ok ? `<div class="inline-warning">${svgIcon('warn', 15)} ${escapeHtml(preview.validation.error)}</div>` : ''}</div>

          <div class="modal-actions">
            <button class="btn" id="btn-cancel-trade" type="button">${fromDebt ? '← Quay lại xử lý nợ' : 'Hủy'}</button>
            <button class="btn btn-success btn-lg" id="btn-send-trade" type="button" ${busy || !preview.validation.ok ? 'disabled' : ''}>Gửi đề nghị cho ${escapeHtml(toPlayer.name)}</button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      this.tradeModalOpen = false;
      this.tradeDraft = null;
      this.tradeFeedback = null;
      this.callbacks.onClearTradeFeedback();
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    };
    this.modalHost.querySelector('#btn-close-trade')?.addEventListener('click', close);
    this.modalHost.querySelector('#btn-cancel-trade')?.addEventListener('click', close);

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-partner-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = Number(btn.dataset.partnerId);
        if (!this.tradeDraft || nextId === this.tradeDraft.toPlayerId) return;
        this.tradeDraft = {
          ...this.tradeDraft,
          toPlayerId: nextId,
          requestCash: 0,
          requestTileIndices: [],
          requestJailCards: 0,
        };
        this.modalRenderSignature = '';
        this.refreshCurrentModal();
      });
    });

    this.modalHost.querySelectorAll<HTMLInputElement>('[data-trade-tile]').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (!this.tradeDraft) return;
        const side = chk.dataset.tradeSide;
        const tileIndex = Number(chk.dataset.tradeTile);
        const list =
          side === 'offer'
            ? [...this.tradeDraft.offerTileIndices]
            : [...this.tradeDraft.requestTileIndices];
        const next = chk.checked
          ? Array.from(new Set([...list, tileIndex]))
          : list.filter((x) => x !== tileIndex);
        this.tradeDraft =
          side === 'offer'
            ? { ...this.tradeDraft, offerTileIndices: next }
            : { ...this.tradeDraft, requestTileIndices: next };
        this.modalRenderSignature = '';
        this.refreshCurrentModal();
      });
    });

    // Cập nhật tại chỗ (KHÔNG thay innerHTML) khi nhập số tiền để không nuốt cú click đầu tiên vào nút Gửi đề nghị!
    const updateCashInPlace = (side: 'offer' | 'request', nextVal: number, syncInput = false) => {
      if (!this.tradeDraft) return;
      const cap = side === 'offer' ? fromPlayer.cash : toPlayer.cash;
      const clamped = Math.max(0, Math.min(cap, Math.floor(Number.isFinite(nextVal) ? nextVal : 0)));
      this.tradeDraft =
        side === 'offer'
          ? { ...this.tradeDraft, offerCash: clamped }
          : { ...this.tradeDraft, requestCash: clamped };
      if (syncInput) {
        const el = this.modalHost.querySelector<HTMLInputElement>(
          side === 'offer' ? '#trade-offer-cash' : '#trade-request-cash',
        );
        if (el) el.value = String(clamped);
      }
      const livePreview = buildTradePreview(state, this.tradeDraft);
      const lossMain = this.modalHost.querySelector('#trade-loss-main');
      if (lossMain) {
        lossMain.textContent = formatSideList(livePreview.from.giveTiles, livePreview.from.giveCash, livePreview.from.giveJailCards);
      }
      const gainMain = this.modalHost.querySelector('#trade-gain-main');
      if (gainMain) {
        gainMain.textContent = formatSideList(livePreview.from.receiveTiles, livePreview.from.receiveCash, livePreview.from.receiveJailCards);
      }
      const lossEq = this.modalHost.querySelector('#trade-loss-eq');
      if (lossEq) lossEq.textContent = formatMoney(livePreview.from.giveEquityTotal);
      const gainEq = this.modalHost.querySelector('#trade-gain-eq');
      if (gainEq) gainEq.textContent = formatMoney(livePreview.from.receiveEquityTotal);
      const strip = this.modalHost.querySelector('#trade-summary-strip');
      if (strip) {
        strip.innerHTML = `
          <span>Tiền mặt của bạn: <strong>${formatMoney(livePreview.from.cashBefore)} → ${formatMoney(livePreview.from.cashAfter)}</strong> (<span class="${livePreview.from.netCashDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(livePreview.from.netCashDelta)}</span>)</span>
          <span>Chênh lệch tài sản quy đổi: <strong class="${livePreview.from.netWorthDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(livePreview.from.netWorthDelta)}</strong> <small>(đất thế chấp tính 50%)</small></span>
        `;
      }
      const valSlot = this.modalHost.querySelector('#trade-validation-slot');
      if (valSlot) {
        valSlot.innerHTML = !livePreview.validation.ok
          ? `<div class="inline-warning">${svgIcon('warn', 15)} ${escapeHtml(livePreview.validation.error)}</div>`
          : '';
      }
      const sendBtn = this.modalHost.querySelector<HTMLButtonElement>('#btn-send-trade');
      if (sendBtn) {
        sendBtn.disabled = busy || !livePreview.validation.ok;
      }
    };

    const offerInput = this.modalHost.querySelector<HTMLInputElement>('#trade-offer-cash');
    const requestInput = this.modalHost.querySelector<HTMLInputElement>('#trade-request-cash');
    offerInput?.addEventListener('input', () => updateCashInPlace('offer', Number(offerInput.value), false));
    offerInput?.addEventListener('change', () => updateCashInPlace('offer', Number(offerInput.value), false));
    requestInput?.addEventListener('input', () => updateCashInPlace('request', Number(requestInput.value), false));
    requestInput?.addEventListener('change', () => updateCashInPlace('request', Number(requestInput.value), false));

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-cash-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [side, raw] = btn.dataset.cashSet!.split(':');
        updateCashInPlace(side as 'offer' | 'request', Number(raw), true);
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-cash-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [side, raw] = btn.dataset.cashAdd!.split(':');
        const cur = side === 'offer' ? this.tradeDraft!.offerCash : this.tradeDraft!.requestCash;
        updateCashInPlace(side as 'offer' | 'request', cur + Number(raw), true);
      });
    });

    this.modalHost.querySelector<HTMLSelectElement>('#trade-offer-cards')?.addEventListener('change', (e) => {
      if (!this.tradeDraft) return;
      this.tradeDraft = {
        ...this.tradeDraft,
        offerJailCards: Number((e.target as HTMLSelectElement).value),
      };
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });
    this.modalHost.querySelector<HTMLSelectElement>('#trade-request-cards')?.addEventListener('change', (e) => {
      if (!this.tradeDraft) return;
      this.tradeDraft = {
        ...this.tradeDraft,
        requestJailCards: Number((e.target as HTMLSelectElement).value),
      };
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });

    this.modalHost.querySelector('#btn-send-trade')?.addEventListener('click', () => {
      if (!this.tradeDraft) return;
      const offer = {
        ...this.tradeDraft,
        offerTileIndices: [...this.tradeDraft.offerTileIndices],
        requestTileIndices: [...this.tradeDraft.requestTileIndices],
      };
      this.tradeModalOpen = false;
      this.tradeDraft = null;
      this.callbacks.onAction(fromPlayerId, { type: 'propose_trade', offer });
    });
  }

  private renderTradeResponseModal(state: GameState, busy: boolean, isAiTurn: boolean): void {
    const offer = state.pendingTrade!.offer;
    const preview = buildTradePreview(state, offer);
    const fromCh = this.characters[offer.fromPlayerId] ?? this.characters[0];
    const toCh = this.characters[offer.toPlayerId] ?? this.characters[0];

    const renderList = (tiles: { name: string; color: string; price: number; mortgaged: boolean }[], cash: number, cards: number) => {
      const items: string[] = [];
      for (const t of tiles) {
        items.push(`
          <div class="summary-asset-row">
            <span class="prop-dot" style="background:${t.color};"></span>
            <span class="summary-asset-name">${escapeHtml(t.name)}</span>
            ${t.mortgaged ? '<span class="mini-badge badge-mort">Thế chấp</span>' : ''}
            <strong>${t.mortgaged ? Math.round(t.price / 2) : t.price} tr</strong>
          </div>
        `);
      }
      if (cash > 0) {
        items.push(`<div class="summary-asset-row"><span>${svgIcon('money_wing', 15)}</span><span class="summary-asset-name">Tiền mặt</span><strong>${formatMoney(cash)}</strong></div>`);
      }
      if (cards > 0) {
        items.push(`<div class="summary-asset-row"><span>${svgIcon('ticket', 15)}</span><span class="summary-asset-name">Thẻ thoát kẹt xe</span><strong>${cards} thẻ</strong></div>`);
      }
      return items.length > 0 ? items.join('') : '<div class="mini-empty">Không có gì</div>';
    };

    const receiverBonus =
      preview.to.completesGroups.length > 0
        ? `<div class="impact-pill impact-good">${svgIcon('sparkle', 15)} Đồng ý sẽ giúp ${escapeHtml(preview.to.playerName)} ĐỦ NHÓM ${preview.to.completesGroups.join(', ')}!</div>`
        : '';
    const senderBonus =
      preview.from.completesGroups.length > 0
        ? `<div class="impact-pill impact-warn">${svgIcon('warn', 15)} Đối phương (${escapeHtml(preview.from.playerName)}) sẽ ĐỦ NHÓM ${preview.from.completesGroups.join(', ')}!</div>`
        : '';

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl">
          <div class="trade-vs-header">
            <div class="vs-person">
              <img src="${this.avatarUris[offer.fromPlayerId]}" alt="${escapeHtml(preview.from.playerName)}" style="border-color:${fromCh.color};background:${fromCh.accentColor};" />
              <div>
                <div class="vs-role">Người gửi đề nghị</div>
                <strong style="color:${fromCh.color};">${escapeHtml(preview.from.playerName)}</strong>
              </div>
            </div>
            <div class="vs-center">⇄<br/><span>ĐỔI ĐẤT</span></div>
            <div class="vs-person">
              <div style="text-align:right;">
                <div class="vs-role">Người quyết định</div>
                <strong style="color:${toCh.color};">${escapeHtml(preview.to.playerName)}</strong>
              </div>
              <img src="${this.avatarUris[offer.toPlayerId]}" alt="${escapeHtml(preview.to.playerName)}" style="border-color:${toCh.color};background:${toCh.accentColor};" />
            </div>
          </div>

          <div class="trade-columns">
            <div class="trade-col trade-col-get">
              <div class="trade-col-head">
                <strong class="text-income">${escapeHtml(preview.to.playerName)} ĐƯỢC</strong>
                <span>Quy đổi: ${formatMoney(preview.to.receiveEquityTotal)}</span>
              </div>
              <div class="summary-assets-list">${renderList(preview.to.receiveTiles, preview.to.receiveCash, preview.to.receiveJailCards)}</div>
              ${receiverBonus}
            </div>

            <div class="trade-col trade-col-give">
              <div class="trade-col-head">
                <strong class="text-expense">${escapeHtml(preview.to.playerName)} MẤT</strong>
                <span>Quy đổi: ${formatMoney(preview.to.giveEquityTotal)}</span>
              </div>
              <div class="summary-assets-list">${renderList(preview.to.giveTiles, preview.to.giveCash, preview.to.giveJailCards)}</div>
              ${senderBonus}
            </div>
          </div>

          <div class="trade-summary-strip">
            <span>Tiền mặt <strong>${escapeHtml(preview.to.playerName)}</strong>: <strong>${formatMoney(preview.to.cashBefore)} → ${formatMoney(preview.to.cashAfter)}</strong> (<span class="${preview.to.netCashDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(preview.to.netCashDelta)}</span>)</span>
            <span>Chênh lệch quy đổi: <strong class="${preview.to.netWorthDelta >= 0 ? 'text-income' : 'text-expense'}">${this.getSignedMoney(preview.to.netWorthDelta)}</strong></span>
          </div>

          ${
            isAiTurn
              ? `<div class="ai-wait-banner">${svgIcon('robot', 15)} Đang chờ <strong style="color:${toCh.color};">${escapeHtml(preview.to.playerName)}</strong> cân nhắc đề nghị đổi đất...</div>`
              : `<div class="modal-actions">
                  <button class="btn btn-success btn-lg" id="btn-accept-trade" type="button" ${busy ? 'disabled' : ''}>${svgIcon('check_circle', 15)} Đồng ý đổi đất</button>
                  <button class="btn btn-danger btn-lg" id="btn-reject-trade" type="button" ${busy ? 'disabled' : ''}>${svgIcon('close', 15)} Từ chối</button>
                </div>`
          }
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-accept-trade')?.addEventListener('click', () => {
      this.callbacks.onAction(offer.toPlayerId, { type: 'accept_trade' });
    });
    this.modalHost.querySelector('#btn-reject-trade')?.addEventListener('click', () => {
      this.callbacks.onAction(offer.toPlayerId, { type: 'reject_trade' });
    });
  }

  private renderAssetModal(state: GameState, playerId: number, busy: boolean): void {
    const summary = buildAssetSummary(state, playerId);

    const rowsHtml =
      summary.rows.length === 0
        ? '<div class="mini-empty" style="padding:24px 0;text-align:center;">Bạn chưa sở hữu bất động sản nào để thế chấp hoặc bán nhà.</div>'
        : summary.rows
            .map((r) => {
              const buildText = r.hasHotel
                ? `${svgIcon('hotel', 15)} 1 cao ốc`
                : r.houses > 0
                  ? `${svgIcon('house', 15)} ${r.houses} nhà`
                  : '';
              const statusBadge = r.mortgaged
                ? '<span class="mini-badge badge-mort">Đang thế chấp</span>'
                : r.totalInGroup > 0 && r.ownedInGroup === r.totalInGroup
                  ? '<span class="mini-badge badge-monopoly">Đủ nhóm</span>'
                  : '';

              const actions: string[] = [];
              const impactNotes: string[] = [];

              if (r.hasHotel || r.houses > 0) {
                actions.push(
                  `<button class="btn btn-warning btn-sm" data-asset-sell="${r.tileIndex}" ${busy || !r.canSellBuilding ? 'disabled' : ''}>Bán nhà (+${r.sellBuildingRefund} tr)</button>`,
                );
                impactNotes.push(
                  r.canSellBuilding
                    ? `Bán: nhận +${r.sellBuildingRefund} tr (giảm tiền thuê).`
                    : r.sellDisabledReason ?? '',
                );
              }

              if (r.mortgaged) {
                actions.push(
                  `<button class="btn btn-primary btn-sm" data-asset-unmort="${r.tileIndex}" ${busy || !r.canUnmortgage ? 'disabled' : ''}>Chuộc (-${r.unmortgageCost} tr)</button>`,
                );
                impactNotes.push(
                  r.canUnmortgage
                    ? r.unmortgageCost === r.mortgageValue
                      ? `Chuộc: mất -${r.unmortgageCost} tr (miễn lãi 10%), mở lại thu thuê.`
                      : `Chuộc: mất -${r.unmortgageCost} tr (gồm lãi 10%), mở lại thu thuê.`
                    : r.unmortgageDisabledReason ?? '',
                );
              } else {
                actions.push(
                  `<button class="btn btn-danger btn-sm" data-asset-mort="${r.tileIndex}" ${busy || !r.canMortgage ? 'disabled' : ''}>Thế chấp (+${r.mortgageValue} tr)</button>`,
                );
                impactNotes.push(
                  r.canMortgage
                    ? `Thế chấp: nhận +${r.mortgageValue} tr, mất quyền thu thuê (chuộc lại -${r.unmortgageCost} tr).`
                    : r.mortgageDisabledReason ?? '',
                );
              }

              return `
                <div class="asset-manage-row asset-row-colored ${r.mortgaged ? 'is-mortgaged' : ''}" style="--row-color:${r.color};">
                  <div class="asset-manage-left">
                    <div class="asset-manage-title">
                      <span class="prop-dot" style="background:${r.color};"></span>
                      <strong>${escapeHtml(r.name)}</strong>
                      <span class="asset-group-tag">${escapeHtml(r.groupLabel)} ${r.totalInGroup > 0 ? `${r.ownedInGroup}/${r.totalInGroup}` : ''}</span>
                      ${buildText ? `<span class="asset-build-tag">${buildText}</span>` : ''}
                      ${statusBadge}
                    </div>
                  </div>
                  <div class="asset-manage-actions">${actions.join('')}</div>
                </div>
              `;
            })
            .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl dialog-v2 dialog-asset">
          <div class="dialog-v2-head head-asset">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${fluentImg('bank', 34)}</div>
              <div>
                <div class="dialog-banner-eyebrow">QUẢN LÝ • ${escapeHtml(summary.playerName)}</div>
                <h2 class="dialog-banner-title">Tài sản &amp; Thế chấp</h2>
              </div>
            </div>
            <button class="btn btn-sm btn-outline" id="btn-close-assets" type="button">Đóng</button>
          </div>

          <div class="stats-4-grid compact-kpi-grid">
            <div class="metric-card metric-icon-card">
              ${fluentImg('money_bag', 26)}
              <div><span>Tiền mặt</span><strong class="text-income">${formatMoney(summary.cash)}</strong></div>
            </div>
            <div class="metric-card metric-icon-card">
              ${fluentImg('house', 26)}
              <div><span>Sở hữu</span><strong>${summary.totalOwned} ô (${summary.mortgagedCount} TC)</strong></div>
            </div>
            <div class="metric-card metric-icon-card">
              ${fluentImg('coin', 26)}
              <div><span>Thế chấp tối đa</span><strong class="${summary.immediateMortgageTotal > 0 ? 'text-income' : ''}">${summary.immediateMortgageTotal > 0 ? `+${formatMoney(summary.immediateMortgageTotal)}` : '0 tr'}</strong></div>
            </div>
            <div class="metric-card metric-icon-card">
              ${fluentImg('lock', 26)}
              <div><span>Chuộc hết</span><strong class="${summary.totalUnmortgageCost > 0 ? 'text-expense' : ''}">${summary.totalUnmortgageCost > 0 ? `-${formatMoney(summary.totalUnmortgageCost)}` : '0 tr'}</strong></div>
            </div>
          </div>

          <div class="asset-manage-list">${rowsHtml}</div>

          <div class="modal-actions">
            <button class="btn btn-primary" id="btn-assets-open-trade" type="button">${fluentImg('trade', 18)} Đổi đất</button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      this.assetModalOpen = false;
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    };
    this.modalHost.querySelector('#btn-close-assets')?.addEventListener('click', close);
    this.modalHost.querySelector('#btn-assets-open-trade')?.addEventListener('click', () => {
      this.openTradeModal(state, playerId);
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-asset-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAction(playerId, {
          type: 'sell_building',
          tileIndex: Number(btn.dataset.assetSell),
        });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-asset-mort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAction(playerId, {
          type: 'mortgage_property',
          tileIndex: Number(btn.dataset.assetMort),
        });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-asset-unmort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAction(playerId, {
          type: 'unmortgage_property',
          tileIndex: Number(btn.dataset.assetUnmort),
        });
      });
    });
  }

  private renderDebtModal(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
    isAiTurn: boolean,
  ): void {
    const debt = state.pendingDebts[0];
    const debtor = state.players.find((p) => p.id === debt.debtorId);
    if (!debtor || decisionPlayerId !== debtor.id) return;

    const creditor =
      debt.creditorId !== null ? state.players.find((p) => p.id === debt.creditorId) ?? null : null;
    const debtorCh = this.characters[debtor.id] ?? this.characters[0];
    const canPay = debtor.cash >= debt.amount;
    const diff = debtor.cash - debt.amount;
    const summary = buildAssetSummary(state, debtor.id);
    const aliveOthers = state.players.filter((p) => !p.bankrupt && p.id !== debtor.id);

    const actionableRows = summary.rows.filter((r) => r.canSellBuilding || r.canMortgage);
    const lockedRows = summary.rows.filter((r) => !r.canSellBuilding && !r.canMortgage);

    const assetsHtml = actionableRows
      .map((r) => {
        const buildText = r.hasHotel ? `${svgIcon('hotel', 15)} Cao ốc` : r.houses > 0 ? `${svgIcon('house', 15)} ${r.houses} nhà` : '';
        return `
          <div class="debt-asset-row">
            <div class="debt-asset-info">
              <div class="asset-manage-title">
                <span class="prop-dot" style="background:${r.color};"></span>
                <strong>${escapeHtml(r.name)}</strong>
                ${buildText ? `<span class="asset-build-tag">${buildText}</span>` : ''}
              </div>
              <div class="asset-manage-impact">
                ${r.canSellBuilding ? `Bán nhà: <strong>+${r.sellBuildingRefund} tr</strong> (giảm tiền thuê). ` : ''}
                ${r.canMortgage ? `Thế chấp: <strong>+${r.mortgageValue} tr</strong>, ngưng thu thuê (chuộc lại -${r.unmortgageCost} tr).` : ''}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              ${r.canSellBuilding ? `<button class="btn btn-warning btn-sm" data-debt-sell="${r.tileIndex}" ${busy || isAiTurn ? 'disabled' : ''}>Bán nhà (+${r.sellBuildingRefund} tr)</button>` : ''}
              ${r.canMortgage ? `<button class="btn btn-danger btn-sm" data-debt-mort="${r.tileIndex}" ${busy || isAiTurn ? 'disabled' : ''}>Thế chấp (+${r.mortgageValue} tr)</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    const lockedHtml =
      lockedRows.length > 0
        ? `<div class="debt-locked-note">Không thể thanh lý ngay: ${lockedRows.map((r) => `${escapeHtml(r.name)} (${r.mortgaged ? 'đã thế chấp' : escapeHtml(r.mortgageDisabledReason ?? 'đang khóa')})`).join(' • ')}</div>`
        : '';

    const debtPct = debt.amount > 0 ? Math.max(0, Math.min(100, Math.round((debtor.cash / debt.amount) * 100))) : 100;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl dialog-v2 dialog-debt">
          <div class="dialog-v2-head head-debt">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${fluentImg('money_wing', 34)}</div>
              <div>
                <div class="dialog-banner-eyebrow">XỬ LÝ NỢ ${state.pendingDebts.length > 1 ? `(1/${state.pendingDebts.length})` : ''} • ${escapeHtml(debt.reason)}</div>
                <h2 class="dialog-banner-title">${escapeHtml(debtor.name)} → ${creditor ? escapeHtml(creditor.name) : 'Ngân hàng'}</h2>
              </div>
            </div>
            <div class="dialog-v2-price-chip is-danger">
              <span>Cần trả</span>
              <strong>-${formatMoney(debt.amount)}</strong>
            </div>
          </div>

          <div class="debt-progress-box ${canPay ? 'is-ready' : 'is-short'}">
            <div class="debt-progress-meta">
              <span>${fluentImg('money_bag', 20)} <strong>${formatMoney(debtor.cash)}</strong> / <strong>${formatMoney(debt.amount)}</strong></span>
              <strong>${canPay ? `Dư +${formatMoney(diff)}` : `Thiếu ${formatMoney(Math.abs(diff))}`}</strong>
            </div>
            <div class="debt-progress-track">
              <div class="debt-progress-fill" style="width:${debtPct}%;"></div>
            </div>
            <div class="debt-progress-sub">Xoay thêm tối đa: <strong>+${formatMoney(summary.maxLiquidatableCash)}</strong></div>
          </div>

          ${
            assetsHtml
              ? `<div class="debt-assets-list">${assetsHtml}</div>`
              : '<div class="mini-empty" style="text-align:center;padding:10px 0;">Không còn nhà hoặc ô đất chưa thế chấp có thể thanh lý ngay.</div>'
          }
          ${lockedHtml}

          ${
            isAiTurn
              ? `<div class="ai-wait-banner">${svgIcon('robot', 15)} Đang chờ <strong style="color:${debtorCh.color};">${escapeHtml(debtor.name)}</strong> xử lý khoản nợ ${formatMoney(debt.amount)}...</div>`
              : `<div class="modal-actions">
                  <button class="btn btn-success btn-lg" id="btn-pay-debt" type="button" ${busy || !canPay ? 'disabled' : ''}>
                    ${canPay ? `${svgIcon('check_circle', 15)} Trả nợ ${debt.amount} tr (còn ${diff} tr)` : `Cần thêm ${Math.abs(diff)} tr để trả`}
                  </button>
                  ${
                    debtor.tacticCards.includes('instant_cash_100')
                      ? `<button class="btn btn-primary" id="btn-debt-instant-cash" type="button" ${busy ? 'disabled' : ''}>${fluentImg('money_bag', 18)} +100 tr</button>`
                      : ''
                  }
                  ${
                    canDeferCurrentDebt(state, debtor.id)
                      ? `<button class="btn btn-warning" id="btn-defer-debt" type="button" ${busy ? 'disabled' : ''}>${svgIcon('clock', 15)} Hoãn nợ 2 vòng (đến Vòng ${state.round + TACTIC_RULES.deferDebtRounds})</button>`
                      : ''
                  }
                  <button class="btn btn-primary" id="btn-debt-trade" type="button" ${busy || aliveOthers.length === 0 ? 'disabled' : ''}>${svgIcon('trade', 15)} Đổi đất gom tiền</button>
                  <button class="btn btn-danger" id="btn-bankrupt" type="button" ${busy ? 'disabled' : ''}>Tuyên bố phá sản...</button>
                </div>`
          }
        </div>
      </div>
    `;

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-debt-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAction(debtor.id, {
          type: 'sell_building',
          tileIndex: Number(btn.dataset.debtSell),
        });
      });
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-debt-mort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAction(debtor.id, {
          type: 'mortgage_property',
          tileIndex: Number(btn.dataset.debtMort),
        });
      });
    });

    this.modalHost.querySelector('#btn-debt-trade')?.addEventListener('click', () => {
      this.openTradeModal(state, debtor.id);
    });

    this.modalHost.querySelector('#btn-pay-debt')?.addEventListener('click', () => {
      this.callbacks.onAction(debtor.id, { type: 'pay_debt' });
    });

    this.modalHost.querySelector('#btn-debt-instant-cash')?.addEventListener('click', () => {
      this.callbacks.onAction(debtor.id, { type: 'use_tactic_instant_cash' });
    });

    this.modalHost.querySelector('#btn-defer-debt')?.addEventListener('click', () => {
      this.callbacks.onAction(debtor.id, { type: 'use_tactic_defer_debt' });
    });

    this.modalHost.querySelector('#btn-bankrupt')?.addEventListener('click', () => {
      this.bankruptcyConfirmOpen = true;
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });
  }

  private renderBankruptcyConfirmModal(
    state: GameState,
    debtorId: number,
    debt: GameState['pendingDebts'][number],
    busy: boolean,
  ): void {
    const bp = buildBankruptcyPreview(state, debtorId, debt);
    const debtorCh = this.characters[debtorId] ?? this.characters[0];
    const creditorCh = bp.creditorId !== null ? this.characters[bp.creditorId] ?? this.characters[0] : null;

    const tilesHtml =
      bp.tiles.length === 0
        ? '<div class="mini-empty">Không sở hữu ô đất nào.</div>'
        : `<div class="bankrupt-chips">
            ${bp.tiles
              .map(
                (t) => `
                <span class="prop-chip ${t.mortgaged ? 'mortgaged' : ''}">
                  <span class="prop-dot" style="background:${t.color};"></span>
                  <span>${escapeHtml(t.name)}${t.hasHotel ? ` ${svgIcon('hotel', 15)}` : t.houses > 0 ? ` ${`${svgIcon('house', 15)}`.repeat(t.houses)}` : ''}${t.mortgaged ? ' (TC)' : ''}</span>
                </span>`,
              )
              .join('')}
          </div>`;

    const avoidableBanner = bp.canAvoidBankruptcy
      ? `<div class="inline-warning">${svgIcon('warn', 15)} Bạn vẫn có thể xoay đủ <strong>${formatMoney(bp.maxCashIfLiquidated)}</strong> (vượt khoản nợ ${formatMoney(bp.debtAmount)}) nếu bán nhà hoặc thế chấp! Hãy cân nhắc trước khi phá sản.</div>`
      : `<div class="debt-locked-note" style="background:#fef2f2;border-color:#fca5a5;color:#991b1b;">Ngay cả khi bán nhà và thế chấp hết (${formatMoney(bp.maxCashIfLiquidated)}) vẫn không đủ trả ${formatMoney(bp.debtAmount)} (trừ khi đổi đất được hỗ trợ).</div>`;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card xl">
          <div class="dialog-debt-banner">
            <div class="debt-parties">
              <img class="header-avatar" src="${this.avatarUris[debtorId]}" alt="${escapeHtml(bp.debtorName)}" style="border-color:${debtorCh.color};background:${debtorCh.accentColor};" />
              <div>
                <div class="dialog-banner-eyebrow">${svgIcon('alert', 15)} XÁC NHẬN KHÔNG THỂ HOÀN TÁC</div>
                <h2 class="dialog-banner-title">Tuyên bố phá sản?</h2>
                <div class="dialog-banner-sub">${escapeHtml(bp.debtorName)} nợ ${formatMoney(bp.debtAmount)} cho ${escapeHtml(bp.creditorName)} (${escapeHtml(bp.debtReason)})</div>
              </div>
            </div>
            ${
              creditorCh
                ? `<img class="header-avatar" src="${this.avatarUris[bp.creditorId!]}" alt="${escapeHtml(bp.creditorName)}" style="border-color:${creditorCh.color};background:${creditorCh.accentColor};" />`
                : '<div class="debt-creditor-badge"><span>Xử lý bởi</span><strong>Ngân hàng</strong></div>'
            }
          </div>

          ${avoidableBanner}

          <div class="trade-columns">
            <div class="trade-col trade-col-give">
              <div class="trade-col-head">
                <strong class="text-expense">${escapeHtml(bp.debtorName)} MẤT</strong>
                <span>Loại khỏi ván đấu</span>
              </div>
              <div class="summary-asset-row"><span>${svgIcon('money_wing', 15)}</span><span class="summary-asset-name">Tiền mặt hiện có</span><strong class="${bp.cashBefore > 0 ? 'text-expense' : ''}">${bp.cashBefore > 0 ? `-${formatMoney(bp.cashBefore)}` : '0 tr'}</strong></div>
              <div class="summary-asset-row"><span>${svgIcon('crane', 15)}</span><span class="summary-asset-name">Nhà / cao ốc bị thanh lý (50%)</span><strong class="${bp.buildingRefund > 0 ? 'text-expense' : ''}">${bp.buildingRefund > 0 ? `-${formatMoney(bp.buildingRefund)}` : '0 tr'}</strong></div>
              <div class="summary-asset-row"><span>${svgIcon('ticket', 15)}</span><span class="summary-asset-name">Thẻ thoát kẹt xe</span><strong class="${bp.jailFreeCardCount > 0 ? 'text-expense' : ''}">${bp.jailFreeCardCount > 0 ? `-${bp.jailFreeCardCount} thẻ` : '0 thẻ'}</strong></div>
              <div style="margin-top:4px;font-size:13px;font-weight:700;color:#1e293b;">Toàn bộ ${bp.tiles.length} ô đất:</div>
              ${tilesHtml}
            </div>

            <div class="trade-col trade-col-get">
              <div class="trade-col-head">
                <strong class="${bp.isBankCreditor ? '' : 'text-income'}">${bp.isBankCreditor ? 'NGÂN HÀNG XỬ LÝ' : `${escapeHtml(bp.creditorName)} ĐƯỢC`}</strong>
                <span>Còn ${bp.remainingPlayersAfter} người chơi</span>
              </div>
              ${
                bp.isBankCreditor
                  ? `
                    <div class="summary-asset-row"><span>${svgIcon('gavel', 15)}</span><span class="summary-asset-name">Đem đấu giá toàn bộ ô đất</span><strong>${bp.tiles.length} ô</strong></div>
                    <div class="summary-asset-row"><span>${svgIcon('unlock', 15)}</span><span class="summary-asset-name">Tất cả ô được giải chấp &amp; xóa nhà</span><strong>Trống</strong></div>
                    <div class="summary-asset-row"><span>${svgIcon('ticket', 15)}</span><span class="summary-asset-name">Thẻ thoát kẹt trả về chồng bỏ</span><strong>${bp.jailFreeCardCount} thẻ</strong></div>
                  `
                  : `
                    <div class="summary-asset-row"><span>${svgIcon('money_wing', 15)}</span><span class="summary-asset-name">Tổng tiền mặt nhận (gồm thanh lý nhà)</span><strong class="${bp.totalCashLost > 0 ? 'text-income' : ''}">${bp.totalCashLost > 0 ? `+${formatMoney(bp.totalCashLost)}` : '0 tr'}</strong></div>
                    <div class="summary-asset-row"><span>${svgIcon('house', 15)}</span><span class="summary-asset-name">Quyền sở hữu đất (giữ thế chấp nếu có)</span><strong>${bp.tiles.length > 0 ? `+${bp.tiles.length} ô` : '0 ô'}</strong></div>
                    <div class="summary-asset-row"><span>${svgIcon('ticket', 15)}</span><span class="summary-asset-name">Thẻ thoát kẹt xe nhận</span><strong>${bp.jailFreeCardCount > 0 ? `+${bp.jailFreeCardCount} thẻ` : '0 thẻ'}</strong></div>
                  `
              }
            </div>
          </div>

          <div class="modal-actions">
            <button class="btn btn-primary btn-lg" id="btn-cancel-bankrupt" type="button">← Quay lại xử lý nợ</button>
            <button class="btn btn-danger btn-lg" id="btn-confirm-bankrupt" type="button" ${busy ? 'disabled' : ''}>${svgIcon('alert', 15)} Xác nhận phá sản</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-cancel-bankrupt')?.addEventListener('click', () => {
      this.bankruptcyConfirmOpen = false;
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });

    this.modalHost.querySelector('#btn-confirm-bankrupt')?.addEventListener('click', () => {
      this.bankruptcyConfirmOpen = false;
      this.callbacks.onAction(debtorId, { type: 'declare_bankruptcy' });
    });
  }

  flashPlayerCardBuy(playerId: number): void {
    if (this.lastSkipAnimations) return;
    const card = this.root.querySelector<HTMLElement>(`[data-player-card="${playerId}"]`);
    if (!card) return;
    const color = this.characters[playerId]?.color ?? '#1B85C9';
    card.style.setProperty('--buy-flash-color', color);
    card.classList.remove('is-buy-flash');
    void card.offsetWidth;
    card.classList.add('is-buy-flash');
    window.setTimeout(() => {
      card.classList.remove('is-buy-flash');
    }, scaleAnimationDuration(420, this.lastSpeedMultiplier, 120));
  }

  triggerBankruptStamp(playerId: number): void {
    if (this.lastSkipAnimations) return;
    const card = this.root.querySelector<HTMLElement>(`[data-player-card="${playerId}"]`);
    if (!card) return;
    card.classList.remove('is-bankrupt-anim');
    void card.offsetWidth;
    card.classList.add('is-bankrupt-anim');
    window.setTimeout(() => {
      card.classList.remove('is-bankrupt-anim');
    }, scaleAnimationDuration(700, this.lastSpeedMultiplier, 180));
  }

  private clearVictoryConfetti(): void {
    if (this.confettiCleanupTimer !== null) {
      window.clearTimeout(this.confettiCleanupTimer);
      this.confettiCleanupTimer = null;
    }
    this.root.querySelector('.victory-confetti-layer')?.remove();
  }

  private spawnVictoryConfetti(): void {
    this.clearVictoryConfetti();
    if (this.lastSkipAnimations) return;
    const layer = document.createElement('div');
    layer.className = 'victory-confetti-layer';
    const colors = ['#1B85C9', '#D9468F', '#1F9D63', '#E66D1F', '#F2A900'];
    const total = 36;
    for (let i = 0; i < total; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'victory-confetti-piece';
      const fromLeft = i % 2 === 0;
      const startX = fromLeft ? 10 + Math.random() * 14 : 76 + Math.random() * 14;
      const driftX = (fromLeft ? 1 : -1) * (80 + Math.random() * 260);
      const peakY = -(180 + Math.random() * 240);
      const fallY = 480 + Math.random() * 260;
      const rot = (Math.random() - 0.5) * 720;
      const dur = 2400 + Math.random() * 1200;
      const delay = Math.random() * 450;
      piece.style.left = `${startX}%`;
      piece.style.top = '58%';
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--cx', `${driftX.toFixed(0)}px`);
      piece.style.setProperty('--cy-peak', `${peakY.toFixed(0)}px`);
      piece.style.setProperty('--cy-end', `${fallY.toFixed(0)}px`);
      piece.style.setProperty('--crot', `${rot.toFixed(0)}deg`);
      piece.style.animationDuration = `${dur.toFixed(0)}ms`;
      piece.style.animationDelay = `${delay.toFixed(0)}ms`;
      layer.appendChild(piece);
    }
    this.root.appendChild(layer);
    this.confettiCleanupTimer = window.setTimeout(() => {
      this.clearVictoryConfetti();
    }, 4200);
  }

  private renderGameOverModal(state: GameState): void {
    if (this.gameOverReviewingBoard) {
      this.clearVictoryConfetti();
      this.modalHost.innerHTML = `
        <button class="btn btn-warning btn-lg review-board-fab hud-interactive" id="btn-reopen-gameover" type="button">
          ${svgIcon('trophy', 15)} Bảng kết quả
        </button>
      `;
      this.modalHost.querySelector('#btn-reopen-gameover')?.addEventListener('click', () => {
        this.gameOverReviewingBoard = false;
        this.modalRenderSignature = '';
        this.renderGameOverModal(state);
      });
      return;
    }

    const campaign = state.campaign;
    const getWorth = (pid: number) => getDisplayNetWorth(state, pid);

    const ranked = [...state.players].sort((a, b) => {
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return getWorth(b.id) - getWorth(a.id);
    });
    const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];
    const winnerChar = this.characters[winner.id] ?? this.characters[0];
    const winnerPortrait = this.avatarUris[winner.id] ?? '';

    if (campaign) {
      const cfg = CAMPAIGN_CHAPTERS[campaign.chapterId];
      const won = campaign.outcome === 'win';
      const dialogueLines = won ? cfg.winDialogue : cfg.loseDialogue;
      const nextChapterId = won ? getNextCampaignChapterId(cfg.id) : null;
      const nextCfg = nextChapterId ? CAMPAIGN_CHAPTERS[nextChapterId] : null;
      const newlyUnlocked = this.lastNewlyUnlockedChapterId
        ? CAMPAIGN_CHAPTERS[this.lastNewlyUnlockedChapterId]
        : null;

      const dialogueHtml = dialogueLines
        .map((line) => {
          const portrait = this.getSpeakerPortraitByName(line.speaker);
          return `
            <div class="campaign-dialogue-box is-compact">
              <img class="campaign-dialogue-avatar sm" src="${portrait.src}" alt="${escapeHtml(line.speaker)}" style="border-color:${portrait.color};background:${portrait.accent};" />
              <div class="campaign-dialogue-body">
                <div class="campaign-dialogue-speaker" style="color:${portrait.color};">${escapeHtml(line.speaker)}</div>
                <div class="campaign-dialogue-text">“${escapeHtml(line.text)}”</div>
              </div>
            </div>
          `;
        })
        .join('');

      this.modalHost.innerHTML = `
        <div class="modal-backdrop hud-interactive">
          <div class="modal-card wide campaign-gameover-card victory-modal-card ${won && !this.lastSkipAnimations ? 'is-celebrating' : ''}">
            ${won && !this.lastSkipAnimations ? '<div class="victory-sunburst" aria-hidden="true"></div>' : ''}
            <div class="camp-gameover-eyebrow ${won ? 'is-win' : 'is-lose'}">
              ${won ? `<span class="${this.lastSkipAnimations ? '' : 'victory-trophy-bounce'}">${svgIcon('trophy', 15)}</span> HOÀN THÀNH CHIẾN DỊCH` : `${svgIcon('burst', 15)} THẤT BẠI CHIẾN DỊCH`} • CHƯƠNG ${cfg.chapterNumber}
            </div>
            <h2 class="modal-title">${escapeHtml(cfg.title)}</h2>
            <p class="modal-subtitle">${escapeHtml(campaign.endReason ?? '')}</p>

            ${
              newlyUnlocked
                ? `<div class="camp-unlock-banner">${svgIcon('unlock', 15)} Đã mở khóa <strong>${escapeHtml(newlyUnlocked.title)}</strong>!</div>`
                : won && !nextCfg
                  ? `<div class="camp-unlock-banner is-crown">${svgIcon('crown', 15)} Bạn đã chinh phục toàn bộ 4 chương Trùm Phố Sài Gòn!</div>`
                  : ''
            }

            <div class="camp-gameover-dialogues">${dialogueHtml}</div>

            <div class="ranking-list">
              ${ranked
                .map(
                  (p, idx) => `
                    <div class="ranking-row ${p.id === campaign.humanPlayerId ? 'winner' : ''}">
                      <span>#${idx + 1} • ${escapeHtml(p.name)} ${p.id === campaign.humanPlayerId ? '(Bạn)' : ''} ${p.bankrupt ? '(Phá sản)' : ''}</span>
                      <span>${formatMoney(getWorth(p.id))}</span>
                    </div>
                  `,
                )
                .join('')}
            </div>

            <div class="modal-actions">
              <button class="btn btn-outline" id="btn-gameover-review" type="button">Xem lại bàn cờ</button>
              <button class="btn btn-outline" id="btn-gameover-menu" type="button">Về chọn chế độ / chương</button>
              <button class="btn btn-warning" id="btn-gameover-retry" type="button">↻ Chơi lại chương này</button>
              ${
                nextCfg
                  ? `<button class="btn btn-success btn-lg" id="btn-gameover-next" type="button">${svgIcon('play', 15)} ${escapeHtml(nextCfg.name)} (Chương ${nextCfg.chapterNumber})</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;

      if (won) this.spawnVictoryConfetti();

      const startChapterWithIntro = (cid: CampaignChapterId) => {
        this.clearVictoryConfetti();
        this.gameOverReviewingBoard = false;
        this.setupMode = 'campaign';
        this.setupSelectedChapterId = cid;
        this.setupSeed = Math.floor(100000 + Math.random() * 899999);
        const payload = this.buildCampaignStartPayload(cid);
        this.pendingIntroPayload = payload;
        this.pendingIntroChapterId = cid;
        this.pendingIntroLineIndex = 0;
        this.modalRenderSignature = `campaign_intro:${cid}`;
        this.renderIntroDialogueModal();
      };

      this.modalHost.querySelector('#btn-gameover-review')?.addEventListener('click', () => {
        this.gameOverReviewingBoard = true;
        this.renderGameOverModal(state);
      });
      this.modalHost.querySelector('#btn-gameover-menu')?.addEventListener('click', () => {
        this.clearVictoryConfetti();
        this.gameOverReviewingBoard = false;
        this.setupMode = 'campaign';
        this.callbacks.onNewGameRequest();
      });
      this.modalHost.querySelector('#btn-gameover-retry')?.addEventListener('click', () => {
        startChapterWithIntro(cfg.id);
      });
      this.modalHost.querySelector('#btn-gameover-next')?.addEventListener('click', () => {
        if (nextCfg) startChapterWithIntro(nextCfg.id);
      });
      return;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card victory-modal-card ${!this.lastSkipAnimations ? 'is-celebrating' : ''}">
          ${!this.lastSkipAnimations ? '<div class="victory-sunburst" aria-hidden="true"></div>' : ''}
          <div class="victory-podium">
            <img class="victory-avatar" src="${winnerPortrait}" alt="${escapeHtml(winner.name)}" style="border-color:${winnerChar?.color ?? '#F2A900'};background:${winnerChar?.accentColor ?? '#FFF3C4'};" />
            <div class="victory-trophy-badge ${this.lastSkipAnimations ? '' : 'victory-trophy-bounce'}">${svgIcon('trophy', 20)}</div>
          </div>
          <h2 class="modal-title">${escapeHtml(winner.name)} chiến thắng!</h2>
          <p class="modal-subtitle">Trở thành Trùm Phố Sài Gòn sau ${state.round} vòng (${state.turn} lượt)</p>

          <div class="ranking-list">
            ${ranked
              .map(
                (p, idx) => `
                  <div class="ranking-row ${p.id === winner.id ? 'winner' : ''}">
                    <span>#${idx + 1} • ${escapeHtml(p.name)} ${p.bankrupt ? '(Phá sản)' : ''}</span>
                    <span>${formatMoney(getWorth(p.id))}</span>
                  </div>
                `,
              )
              .join('')}
          </div>

          <div class="modal-actions">
            <button class="btn btn-outline" id="btn-gameover-review" type="button">Xem lại bàn cờ</button>
            <button class="btn btn-success btn-lg" id="btn-gameover-new" type="button">Chơi ván mới</button>
          </div>
        </div>
      </div>
    `;

    this.spawnVictoryConfetti();

    this.modalHost.querySelector('#btn-gameover-review')?.addEventListener('click', () => {
      this.gameOverReviewingBoard = true;
      this.renderGameOverModal(state);
    });
    this.modalHost.querySelector('#btn-gameover-new')?.addEventListener('click', () => {
      this.clearVictoryConfetti();
      this.gameOverReviewingBoard = false;
      this.callbacks.onNewGameRequest();
    });
  }

  private renderSkillConfirmModal(state: GameState, playerId: number, busy: boolean): void {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || !player.skillId) return;
    const sk = CHARACTER_SKILLS[player.skillId];
    const ch = this.characters[player.id] ?? this.characters[0];

    let consequenceHtml = '';
    if (player.skillId === 'player_main') {
      const targetIdx = findNearestTileIndex(
        player.position,
        getStationTiles().map((t) => t.index),
      );
      const targetTile = getTile(targetIdx);
      const targetProp = state.properties[targetIdx];
      const wrapsGo = targetIdx < player.position;
      const dist = (targetIdx - player.position + GAME_RULES.boardSize) % GAME_RULES.boardSize;

      let landingLine = 'Ô đặc biệt.';
      let riskClass = 'impact-neutral';
      if (targetProp?.ownerId === null && isPurchasableTile(targetTile)) {
        const priceInfo = getEffectivePurchasePrice(state, player.id, targetIdx);
        landingLine = `Đất trống — có thể mua với giá ${priceInfo.finalPrice} tr${priceInfo.discount > 0 ? ` (giảm ${priceInfo.discount} tr)` : ''}.`;
        riskClass = 'impact-good';
      } else if (targetProp?.ownerId === player.id) {
        landingLine = 'Bến/ga của bạn — dừng miễn phí.';
        riskClass = 'impact-good';
      } else if (targetProp?.mortgaged) {
        landingLine = 'Đang thế chấp — miễn tiền thuê.';
        riskClass = 'impact-good';
      } else if (targetProp?.ownerId !== null) {
        const owner = state.players.find((p) => p.id === targetProp.ownerId);
        const rent = calculateRent(state, targetIdx, 0, { payerId: player.id });
        landingLine = `Của ${owner?.name ?? 'đối thủ'} — sẽ phải trả thuê ${rent} tr!`;
        riskClass = 'impact-warn';
      }

      consequenceHtml = `
        <div class="skill-preview-box">
          <div><strong>Ô đích:</strong> #${targetIdx} ${escapeHtml(targetTile.name)} (cách ${dist} bước)</div>
          <div><strong>Qua Xuất phát:</strong> ${wrapsGo ? `Có (+${GAME_RULES.passGoBonus} tr${state.tacticsEnabled ? ' + chọn thẻ mưu kế' : ''})` : 'Không'}</div>
          <div class="impact-pill ${riskClass}" style="margin-top:4px;">${escapeHtml(landingLine)}</div>
          <div class="skill-cd-warn">Thay thế lượt đổ xúc xắc hiện tại • Hồi chiêu 8 vòng.</div>
        </div>
      `;
    } else if (player.skillId === 'co_sau' && state.pendingBuyTileIndex !== null) {
      const tile = getTile(state.pendingBuyTileIndex);
      if (isPurchasableTile(tile)) {
        const cfg = CHARACTER_SKILLS.co_sau;
        const discount = Math.min(cfg.buyDiscountMax, Math.round(tile.price * cfg.buyDiscountRate));
        const finalPrice = Math.max(0, tile.price - discount);
        consequenceHtml = `
          <div class="skill-preview-box">
            <div><strong>Ô áp dụng:</strong> #${tile.index} ${escapeHtml(tile.name)}</div>
            <div><strong>Giá gốc → Sau giảm:</strong> ${tile.price} tr → <strong class="text-income">${finalPrice} tr</strong> (tiết kiệm ${discount} tr)</div>
            <div><strong>Tiền mặt còn sau khi mua:</strong> ${formatMoney(player.cash - finalPrice)}</div>
            <div class="skill-cd-warn">Hồi chiêu 8 vòng. Chỉ áp dụng cho quyết định mua ô này.</div>
          </div>
        `;
      }
    } else if (player.skillId === 'chu_tu') {
      const ownedCount = countOwnedStationsAndUtilities(state, player.id);
      const gain = getChuTuActiveSkillCash(state, player.id);
      consequenceHtml = `
        <div class="skill-preview-box">
          <div><strong>Số bến/ga & tiện ích sở hữu:</strong> ${ownedCount} ô</div>
          <div><strong>Tiền mặt nhận ngay:</strong> <strong class="text-income">+${gain} tr</strong> (từ ${formatMoney(player.cash)} → ${formatMoney(player.cash + gain)})</div>
          <div class="skill-cd-warn">Không tốn lượt đổ xúc xắc • Hồi chiêu 8 vòng.</div>
        </div>
      `;
    } else if (player.skillId === 'anh_bay') {
      consequenceHtml = player.inJail
        ? `
          <div class="skill-preview-box">
            <div><strong>Hiệu ứng:</strong> Thoát Trạm kẹt xe <strong>miễn phí</strong> (tiết kiệm ${GAME_RULES.jailBail} tr).</div>
            <div class="skill-cd-warn">Hồi chiêu 8 vòng.</div>
          </div>
        `
        : `
          <div class="skill-preview-box">
            <div><strong>Hiệu ứng:</strong> Nhận thêm <strong>+1 lượt đổ xúc xắc</strong> trong lượt này.</div>
            <div class="skill-cd-warn">Cẩn thận: không tránh được tiền thuê khi đáp vào ô đối thủ • Hồi chiêu 8 vòng.</div>
          </div>
        `;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card">
          <h2 class="modal-title">${svgIcon('bolt', 15)} Xác nhận dùng ${escapeHtml(sk.activeName)}</h2>
          <p class="modal-subtitle">
            <strong style="color:${ch.color};">${escapeHtml(player.name)}</strong> • ${escapeHtml(sk.activeDescription)}
          </p>
          ${consequenceHtml}
          <div class="modal-actions">
            <button class="btn btn-outline" id="btn-cancel-skill" type="button">Hủy</button>
            <button class="btn btn-skill btn-lg" id="btn-confirm-skill" type="button" ${busy ? 'disabled' : ''}>${svgIcon('bolt', 15)} Xác nhận dùng kỹ năng</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-cancel-skill')?.addEventListener('click', () => {
      this.skillConfirmOpen = false;
      this.modalRenderSignature = '';
      this.refreshCurrentModal();
    });
    this.modalHost.querySelector('#btn-confirm-skill')?.addEventListener('click', () => {
      this.skillConfirmOpen = false;
      this.callbacks.onAction(player.id, { type: 'use_active_skill' });
    });
  }

  private renderStepAdjustModal(state: GameState, busy: boolean, isAiTurn: boolean): void {
    const pending = state.pendingStepAdjust;
    if (!pending) return;
    const player = state.players.find((p) => p.id === pending.playerId)!;
    const ch = this.characters[player.id] ?? this.characters[0];

    const describeDest = (steps: number): { name: string; note: string; color: string } => {
      const idx = (player.position + steps) % GAME_RULES.boardSize;
      const tile = getTile(idx);
      const prop = state.properties[idx];
      let note = 'Ô đặc biệt';
      if (tile.kind === 'go') note = 'Nhận +200 tr & chọn thẻ mưu kế';
      else if (tile.kind === 'tax') note = `Nộp thuế -${tile.amount} tr`;
      else if (tile.kind === 'go_to_jail') note = 'Vào Trạm kẹt xe!';
      else if (tile.kind === 'chance') note = 'Rút thẻ Cơ hội';
      else if (tile.kind === 'fate') note = 'Rút thẻ Khí vận';
      else if (tile.kind === 'parking') note = 'Nghỉ ngơi an toàn';
      else if (isPurchasableTile(tile)) {
        if (prop.ownerId === null) {
          note = `Đất trống • giá ${tile.price} tr`;
        } else if (prop.ownerId === player.id) {
          note = 'Đất của bạn';
        } else if (prop.mortgaged) {
          note = 'Đang thế chấp (miễn thuê)';
        } else {
          const rent = calculateRent(state, idx, pending.baseSteps, { payerId: player.id });
          note = `Trả thuê ${rent} tr`;
        }
      }
      return { name: `#${idx} ${tile.name}`, note, color: getTileAccentColor(idx) };
    };

      const options: Array<{ delta: -1 | 0 | 1; label: string; badge: string }> = [
      { delta: -1, label: '-1 bước', badge: 'Dùng thẻ' },
      { delta: 0, label: 'Giữ nguyên', badge: 'Giữ thẻ' },
      { delta: 1, label: '+1 bước', badge: 'Dùng thẻ' },
    ];

    const cardsHtml = options
      .map((opt) => {
        const steps = Math.max(1, pending.baseSteps + opt.delta);
        const dest = describeDest(steps);
        return `
          <button
            class="tactic-option-card ${opt.delta === 0 ? 'is-keep' : ''}"
            type="button"
            data-step-delta="${opt.delta}"
            ${busy || isAiTurn ? 'disabled' : ''}
          >
            <div class="tactic-opt-head">
              <strong class="tactic-opt-title">${opt.label}</strong>
              <span class="tactic-opt-badge">${opt.badge}</span>
            </div>
            <div class="tactic-opt-steps">Di chuyển đúng <strong>${steps} bước</strong></div>
            <div class="tactic-opt-dest" style="border-left-color:${dest.color};">
              <div><strong>${escapeHtml(dest.name)}</strong></div>
              <div class="tactic-opt-note">${escapeHtml(dest.note)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card wide">
          <h2 class="modal-title">${svgIcon('compass', 15)} Thẻ Chỉnh ±1 bước</h2>
          <p class="modal-subtitle">
            <strong style="color:${ch.color};">${escapeHtml(player.name)}</strong> vừa đổ <strong>${pending.dice[0]} + ${pending.dice[1]} = ${pending.baseSteps}</strong> bước. Chọn điểm dừng trước khi quân cờ di chuyển!
          </p>
          <div class="tactic-options-grid">${cardsHtml}</div>
          ${
            isAiTurn
              ? `<div class="ai-wait-banner">${svgIcon('robot', 15)} Đang chờ ${escapeHtml(player.name)} chọn bước đi...</div>`
              : ''
          }
        </div>
      </div>
    `;

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-step-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.stepDelta) as -1 | 0 | 1;
        this.callbacks.onAction(player.id, { type: 'choose_step_adjust', delta });
      });
    });
  }

  private renderRentDecisionModal(state: GameState, busy: boolean, isAiTurn: boolean): void {
    const pending = state.pendingRentDecision;
    if (!pending) return;
    const payer = state.players.find((p) => p.id === pending.payerId)!;
    const owner = state.players.find((p) => p.id === pending.ownerId);
    const tile = getTile(pending.tileIndex);
    const payerCh = this.characters[payer.id] ?? this.characters[0];
    const hasFree = payer.tacticCards.includes('free_rent');
    const hasHalf = payer.tacticCards.includes('half_rent');
    const saved = pending.fullRent - pending.halfRent;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card">
          <h2 class="modal-title">${svgIcon('shield', 15)} ${hasFree ? 'Miễn hoặc giảm tiền thuê?' : 'Giảm nửa tiền thuê?'}</h2>
          <p class="modal-subtitle">
            <strong style="color:${payerCh.color};">${escapeHtml(payer.name)}</strong> dừng tại <strong>${escapeHtml(tile.name)}</strong> (của ${escapeHtml(owner?.name ?? 'đối thủ')}).
          </p>
          <div class="stats-4-grid" style="grid-template-columns:1fr 1fr;">
            <div class="metric-card">
              <span>Tiền thuê gốc</span>
              <strong class="text-expense">-${formatMoney(pending.fullRent)}</strong>
            </div>
            <div class="metric-card">
              <span>${hasFree ? 'Miễn thuê còn' : 'Giảm nửa còn'}</span>
              <strong class="text-income">${hasFree ? '0 tr (miễn 100%)' : `-${formatMoney(pending.halfRent)} (tiết kiệm ${saved} tr)`}</strong>
            </div>
          </div>
          ${
            isAiTurn
              ? `<div class="ai-wait-banner">${svgIcon('robot', 15)} Đang chờ ${escapeHtml(payer.name)} quyết định dùng thẻ...</div>`
              : `<div class="modal-actions">
                  ${
                    hasFree
                      ? `<button class="btn btn-success btn-lg" id="btn-use-free-rent" type="button" ${busy ? 'disabled' : ''}>${fluentImg('fate', 18)} Miễn tiền thuê (0 tr)</button>`
                      : ''
                  }
                  ${
                    hasHalf
                      ? `<button class="btn ${hasFree ? 'btn-primary' : 'btn-success btn-lg'}" id="btn-use-half-rent" type="button" ${busy ? 'disabled' : ''}>${svgIcon('shield', 15)} Giảm nửa (trả ${pending.halfRent} tr)</button>`
                      : ''
                  }
                  <button class="btn btn-outline" id="btn-pay-full-rent" type="button" ${busy ? 'disabled' : ''}>Giữ thẻ (trả đủ ${pending.fullRent} tr)</button>
                </div>`
          }
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-use-free-rent')?.addEventListener('click', () => {
      this.callbacks.onAction(payer.id, { type: 'use_tactic_free_rent' });
    });
    this.modalHost.querySelector('#btn-use-half-rent')?.addEventListener('click', () => {
      this.callbacks.onAction(payer.id, { type: 'use_tactic_half_rent' });
    });
    this.modalHost.querySelector('#btn-pay-full-rent')?.addEventListener('click', () => {
      this.callbacks.onAction(payer.id, { type: 'pay_rent_full' });
    });
  }

  private renderActiveTacticPickerModal(
    state: GameState,
    playerId: number,
    cardId: TacticCardId,
  ): void {
    const cardCfg = TACTIC_CARDS[cardId];
    const rarityCfg = TACTIC_RARITIES[cardCfg.rarity];
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;

    let bodyHtml = '';
    if (cardId === 'go_to_station') {
      const stations = getStationTiles().filter((st) => st.index !== player.position);
      bodyHtml = `
        <div class="tactic-picker-grid">
          ${stations
            .map((st) => {
              const prop = state.properties[st.index];
              const wrapsGo = st.index < player.position;
              const status =
                prop.ownerId === null
                  ? `Trống (${st.price} tr)`
                  : prop.ownerId === playerId
                    ? 'Của bạn'
                    : `Của ${escapeHtml(state.players[prop.ownerId]?.name ?? 'AI')}`;
              return `
                <button class="btn btn-outline tactic-pick-item" type="button" data-picker-station="${st.index}">
                  <strong>${escapeHtml(st.name)}</strong>
                  <span>${status}${wrapsGo ? ' • Qua Xuất phát' : ''}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (cardId === 'choose_dice') {
      bodyHtml = `
        <div class="tactic-dice-grid">
          ${Array.from({ length: 11 }, (_, i) => i + 2)
            .map((total) => {
              const destIdx = (player.position + total) % GAME_RULES.boardSize;
              const dest = getTile(destIdx);
              return `
                <button class="btn btn-outline tactic-dice-btn" type="button" data-picker-dice="${total}">
                  <strong>${total}</strong>
                  <span>${escapeHtml(dest.name)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (cardId === 'free_house') {
      const buildable = BOARD_TILES.filter(
        (t) => isPropertyTile(t) && canBuildOnTile(state, playerId, t.index).ok,
      );
      bodyHtml =
        buildable.length === 0
          ? '<div class="mini-empty" style="text-align:center;padding:18px 0;">Chưa có ô nào đủ điều kiện xây (cần đủ nhóm màu, tuân thủ xây đều và còn nhà/cao ốc ngân hàng).</div>'
          : `<div class="tactic-picker-grid">
              ${buildable
                .map((t) => {
                  const prop = state.properties[t.index];
                  const nextLabel = prop.houses >= GAME_RULES.maxHousesPerProperty ? 'Lên Cao ốc' : `Nhà thứ ${prop.houses + 1}`;
                  return `
                    <button class="btn btn-outline tactic-pick-item" type="button" data-picker-house="${t.index}">
                      <strong>${escapeHtml(t.name)}</strong>
                      <span>${nextLabel} • 0 tr</span>
                    </button>
                  `;
                })
                .join('')}
            </div>`;
    } else if (cardId === 'free_land') {
      const freeTiles = BOARD_TILES.filter(
        (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === null,
      );
      bodyHtml =
        freeTiles.length === 0
          ? '<div class="mini-empty" style="text-align:center;padding:18px 0;">Bàn cờ không còn ô đất trống nào.</div>'
          : `<div class="tactic-picker-grid is-scroll">
              ${freeTiles
                .map((t) => {
                  const price = isPurchasableTile(t) ? t.price : 0;
                  return `
                    <button class="btn btn-outline tactic-pick-item" type="button" data-picker-land="${t.index}">
                      <strong>${escapeHtml(t.name)}</strong>
                      <span>Giá gốc ${price} tr → 0 tr</span>
                    </button>
                  `;
                })
                .join('')}
            </div>`;
    }

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card wide dialog-v2">
          <div class="dialog-v2-head" style="background:${rarityCfg.color};">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${fluentImg(this.getTacticFluentIcon(cardId), 34)}</div>
              <div>
                <div class="dialog-banner-eyebrow">THẺ ${rarityCfg.name.toUpperCase()}</div>
                <h2 class="dialog-banner-title">${escapeHtml(cardCfg.name)}</h2>
              </div>
            </div>
            <button class="btn btn-sm btn-outline" id="btn-close-tactic-picker" type="button">Đóng</button>
          </div>
          ${bodyHtml}
        </div>
      </div>
    `;

    const close = () => {
      this.activeTacticPicker = null;
      this.modalRenderSignature = '';
      this.modalHost.innerHTML = '';
    };
    this.modalHost.querySelector('#btn-close-tactic-picker')?.addEventListener('click', close);
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-picker-station]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pickerStation);
        close();
        this.callbacks.onAction(playerId, { type: 'use_tactic_go_to_station', tileIndex: idx });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-picker-dice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const total = Number(btn.dataset.pickerDice);
        close();
        this.callbacks.onAction(playerId, { type: 'use_tactic_choose_dice', total });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-picker-house]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pickerHouse);
        close();
        this.callbacks.onAction(playerId, { type: 'use_tactic_free_house', tileIndex: idx });
      });
    });
    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-picker-land]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pickerLand);
        close();
        this.callbacks.onAction(playerId, { type: 'use_tactic_free_land', tileIndex: idx });
      });
    });
  }

  private renderTacticChoiceModal(state: GameState, busy: boolean, isAiTurn: boolean): void {
    const pending = state.pendingTacticOffer;
    if (!pending) return;
    const player = state.players.find((p) => p.id === pending.playerId)!;
    const ch = this.characters[player.id] ?? this.characters[0];
    const wonCardId: TacticCardId = pending.wonCardId ?? pending.options[0];
    const wonCfg = TACTIC_CARDS[wonCardId];
    const wonRarity = TACTIC_RARITIES[wonCfg.rarity];
    const isFull = player.tacticCards.length >= TACTIC_RULES.maxCards;

    this.activeCrateGuard?.finish();
    this.activeCrateGuard = null;
    stopCrateSpinSound();

    // AI mở hòm nhanh gọn, không bắt người chơi chờ 6 giây
    if (isAiTurn) {
      this.modalHost.innerHTML = `
        <div class="modal-backdrop hud-interactive">
          <div class="modal-card dialog-v2 dialog-crate">
            <div class="dialog-v2-head head-tactic">
              <div class="dialog-v2-head-left">
                <div class="dialog-v2-hero-icon">${fluentImg('card', 32)}</div>
                <div>
                  <div class="dialog-banner-eyebrow">QUA XUẤT PHÁT</div>
                  <h2 class="dialog-banner-title">${escapeHtml(player.name)} đang mở hòm...</h2>
                </div>
              </div>
              <span class="tactic-head-badge" style="color:${ch.color};background:${ch.accentColor};">${escapeHtml(ch.ownerMark)}</span>
            </div>
            <div class="ai-wait-banner">${svgIcon('robot', 15)} Đang mở hòm mưu kế...</div>
          </div>
        </div>
      `;
      return;
    }

    const reelSeed = pending.reelSeed ?? state.turn * 9973 + 17;
    const landingOffset = pending.landingOffset ?? 0;
    const reel = buildCrateReel(wonCardId, reelSeed);
    const slotPitch = 144; // 134px card + 10px gap
    const spinDurationMs = this.lastSkipAnimations
      ? 0
      : scaleAnimationDuration(TACTIC_RULES.crateSpinDurationMs, this.lastSpeedMultiplier, 1200);

    let selectedReplaceIdx = 0;
    let revealed = spinDurationMs === 0;

    const reelHtml = reel
      .map((cid, idx) => {
        const cfg = TACTIC_CARDS[cid];
        const r = TACTIC_RARITIES[cfg.rarity];
        const isGold = cfg.rarity === 'gold';
        const isWinSlot = idx === TACTIC_RULES.crateWinIndex;
        return `
          <div
            class="crate-slot rarity-${cfg.rarity} ${isWinSlot ? 'is-win-slot' : ''}"
            data-crate-slot="${idx}"
            style="--rarity-color:${r.color};--rarity-bg:${r.bgTint};"
          >
            <div class="crate-slot-art">
              ${isGold ? '<span class="crate-gold-q">?</span>' : fluentImg(this.getTacticFluentIcon(cid), 44)}
            </div>
            <div class="crate-slot-name">${isGold ? 'BÍ ẨN' : escapeHtml(cfg.shortName)}</div>
            <span class="crate-slot-bar" style="background:${r.color};"></span>
          </div>
        `;
      })
      .join('');

    const replaceHtml = isFull
      ? `
        <div class="tactic-replace-box">
          <div class="tactic-replace-title">Đã đủ ${TACTIC_RULES.maxCards}/${TACTIC_RULES.maxCards} lá — chọn 1 lá cũ để đổi hoặc bỏ qua:</div>
          <div class="tactic-replace-list">
            ${player.tacticCards
              .map((cid, idx) => {
                const c = TACTIC_CARDS[cid];
                const r = TACTIC_RARITIES[c.rarity];
                return `
                  <label class="tactic-replace-item ${idx === selectedReplaceIdx ? 'selected' : ''}" style="border-color:${r.color};">
                    <input type="radio" name="tactic-replace" value="${idx}" ${idx === selectedReplaceIdx ? 'checked' : ''} />
                    <span>${fluentImg(this.getTacticFluentIcon(cid), 18)} <strong>${escapeHtml(c.name)}</strong></span>
                  </label>`;
              })
              .join('')}
          </div>
        </div>
      `
      : '';

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card wide dialog-v2 dialog-crate">
          <div class="dialog-v2-head head-tactic">
            <div class="dialog-v2-head-left">
              <div class="dialog-v2-hero-icon">${fluentImg('card', 34)}</div>
              <div>
                <div class="dialog-banner-eyebrow">QUA XUẤT PHÁT • ${escapeHtml(player.name)}</div>
                <h2 class="dialog-banner-title">Mở Hòm Mưu Kế (${player.tacticCards.length}/${TACTIC_RULES.maxCards})</h2>
              </div>
            </div>
            <span class="tactic-head-badge" style="color:${ch.color};background:${ch.accentColor};">${escapeHtml(ch.ownerMark)}</span>
          </div>

          <div class="crate-viewport" id="crate-viewport">
            <div class="crate-center-line" aria-hidden="true"></div>
            <div class="crate-track" id="crate-track">${reelHtml}</div>
          </div>

          <div class="crate-reveal-panel ${revealed ? 'is-revealed' : ''}" id="crate-reveal-panel" style="--rarity-color:${wonRarity.color};--rarity-glow:${wonRarity.glowColor};--rarity-bg:${wonRarity.bgTint};">
            <div class="crate-reveal-card">
              <div class="crate-reveal-art">${fluentImg(this.getTacticFluentIcon(wonCardId), 54)}</div>
              <div class="crate-reveal-info">
                <span class="crate-rarity-pill" style="background:${wonRarity.color};">${escapeHtml(wonRarity.name)} • ${wonRarity.ratePercent}%</span>
                <strong class="crate-reveal-name">${escapeHtml(wonCfg.name)}</strong>
                <div class="crate-reveal-desc">${escapeHtml(wonCfg.description)}</div>
              </div>
            </div>
            ${replaceHtml}
          </div>

          <div class="modal-actions" id="crate-actions-row">
            <button class="btn btn-outline" id="btn-crate-skip-spin" type="button" ${revealed ? 'hidden' : ''}>Bỏ qua quay</button>
            <button class="btn btn-success btn-lg" id="btn-crate-claim" type="button" ${!revealed || busy ? 'hidden' : ''}>
              ${isFull ? 'Đổi lá đã chọn' : 'Nhận lá bài'}
            </button>
            <button class="btn btn-outline" id="btn-skip-tactic" type="button" ${!revealed || busy ? 'hidden' : ''}>Bỏ qua</button>
          </div>
        </div>
      </div>
    `;

    const viewportEl = this.modalHost.querySelector<HTMLElement>('#crate-viewport');
    const trackEl = this.modalHost.querySelector<HTMLElement>('#crate-track');
    const revealPanel = this.modalHost.querySelector<HTMLElement>('#crate-reveal-panel');
    const skipSpinBtn = this.modalHost.querySelector<HTMLButtonElement>('#btn-crate-skip-spin');
    const claimBtn = this.modalHost.querySelector<HTMLButtonElement>('#btn-crate-claim');
    const skipTacticBtn = this.modalHost.querySelector<HTMLButtonElement>('#btn-skip-tactic');

    const viewportWidth = viewportEl?.clientWidth || 720;
    const winSlotCenter = TACTIC_RULES.crateWinIndex * slotPitch + 67;
    const finalTranslateX = -(winSlotCenter - viewportWidth / 2 + landingOffset * 134);

    const completeReveal = (withFlash: boolean): void => {
      revealed = true;
      stopCrateSpinSound();
      if (trackEl) {
        trackEl.style.transition = 'none';
        trackEl.style.transform = `translate3d(${finalTranslateX.toFixed(1)}px, 0, 0)`;
      }
      // Nếu trúng Vàng, lật "?" thành icon thật trên ô thắng
      if (wonCfg.rarity === 'gold') {
        const winSlotEl = trackEl?.querySelector<HTMLElement>(`[data-crate-slot="${TACTIC_RULES.crateWinIndex}"]`);
        if (winSlotEl) {
          const artEl = winSlotEl.querySelector('.crate-slot-art');
          const nameEl = winSlotEl.querySelector('.crate-slot-name');
          if (artEl) artEl.innerHTML = fluentImg(this.getTacticFluentIcon(wonCardId), 44);
          if (nameEl) nameEl.textContent = wonCfg.shortName;
        }
      }
      if (revealPanel) {
        revealPanel.classList.add('is-revealed');
        if (withFlash && !this.lastSkipAnimations) {
          revealPanel.classList.add('is-flashing');
          playCrateRevealSfx(wonRarity.tierRank);
        }
      }
      if (skipSpinBtn) skipSpinBtn.hidden = true;
      if (claimBtn) claimBtn.hidden = false;
      if (skipTacticBtn) skipTacticBtn.hidden = false;
    };

    if (spinDurationMs === 0) {
      completeReveal(false);
    } else if (trackEl) {
      trackEl.style.transform = 'translate3d(0px, 0, 0)';
      playCrateSpinSound();
      window.requestAnimationFrame(() => {
        if (!trackEl.isConnected) return;
        trackEl.style.transition = `transform ${spinDurationMs}ms cubic-bezier(0.08, 0.88, 0.14, 1)`;
        trackEl.style.transform = `translate3d(${finalTranslateX.toFixed(1)}px, 0, 0)`;
      });
      this.activeCrateGuard = createAnimationGuard(
        () => {
          this.activeCrateGuard = null;
          completeReveal(true);
        },
        spinDurationMs + 120,
        () => stopCrateSpinSound(),
        (cb, ms) => window.setTimeout(cb, ms),
        (id) => window.clearTimeout(id),
      );
    }

    skipSpinBtn?.addEventListener('click', () => {
      this.activeCrateGuard?.finish();
    });

    this.modalHost.querySelectorAll<HTMLInputElement>('input[name="tactic-replace"]').forEach((inp) => {
      inp.addEventListener('change', () => {
        selectedReplaceIdx = Number(inp.value);
        this.modalHost.querySelectorAll('.tactic-replace-item').forEach((el, idx) => {
          el.classList.toggle('selected', idx === selectedReplaceIdx);
        });
      });
    });

    claimBtn?.addEventListener('click', () => {
      stopCrateSpinSound();
      this.callbacks.onAction(player.id, {
        type: 'pick_tactic_card',
        cardId: wonCardId,
        replaceIndex: isFull ? selectedReplaceIdx : undefined,
      });
    });

    skipTacticBtn?.addEventListener('click', () => {
      stopCrateSpinSound();
      this.callbacks.onAction(player.id, { type: 'pick_tactic_card', cardId: null });
    });
  }
}
