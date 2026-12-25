import {
  AI_DIFFICULTIES,
  BOARD_TILES,
  DEFAULT_CHARACTERS,
  GAME_RULES,
  PROPERTY_GROUPS,
  type AiDifficulty,
  type AiExpression,
  type AiPersonalityId,
  type CharacterConfig,
  type TileConfig,
} from '../data';
import {
  calculateNetWorth,
  canBuildOnTile,
  canMortgageTile,
  canSellBuildingOnTile,
  canUnmortgageTile,
  getCardById,
  getDecisionPlayerId,
  getMortgageValue,
  getSellBuildingRefund,
  getTile,
  getUnmortgageCost,
  isPropertyTile,
  isPurchasableTile,
  type GameAction,
  type GameLogEntry,
  type GameState,
} from '../core';
import { getCharacterPortraitSrc } from '../assets/portraits';
import { CARD_SLOT_RECT } from '../game/layout';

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
  slots: AiSlotConfig[];
}

export interface HudCallbacks {
  onStartGame: (payload: StartGamePayload) => void;
  onAction: (playerId: number, action: GameAction) => void;
  onSelectTile: (tileIndex: number | null) => void;
  onNewGameRequest: () => void;
  onDismissCard: () => void;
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
  private avatarUris: string[];
  private expressionAvatarUris: Record<AiExpression, string>[];

  private leftPlayersHost!: HTMLElement;
  private rightPlayersHost!: HTMLElement;
  private logList!: HTMLElement;
  private actionStatus!: HTMLElement;
  private actionButtons!: HTMLElement;
  private modalHost!: HTMLElement;
  private drawerHost!: HTMLElement;
  private toastHost!: HTMLElement;

  private lastLogLength = 0;
  private customBidAmount: number | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    const expressions: AiExpression[] = ['neutral', 'happy', 'smug', 'worried', 'angry', 'excited'];
    this.expressionAvatarUris = this.characters.map((c) => {
      const map = {} as Record<AiExpression, string>;
      for (const expr of expressions) {
        map[expr] = getCharacterPortraitSrc(c, 256, expr);
      }
      return map;
    });
    this.avatarUris = this.expressionAvatarUris.map((m) => m.neutral);
    this.buildShell();
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="side-column side-left">
        <div class="side-players-slot" id="hud-left-players"></div>
        <div class="log-panel hud-interactive">
          <div class="panel-heading">
            <span>📜 Nhật ký Sài Gòn</span>
            <span class="panel-heading-hint">Thu xanh • Chi đỏ</span>
          </div>
          <div class="log-list" id="hud-log"></div>
        </div>
      </div>

      <div class="side-column side-right">
        <div class="side-players-slot" id="hud-right-players"></div>
        <div class="action-panel hud-interactive">
          <div class="panel-heading">
            <span>🎮 Bảng hành động</span>
            <span id="hud-phase-label" class="panel-heading-phase"></span>
          </div>
          <div class="action-status" id="hud-action-status"></div>
          <div class="action-buttons" id="hud-action-buttons"></div>
          <div class="action-tip">Bấm xúc xắc giữa bàn hoặc phím <kbd>Space</kbd> để đổ.</div>
        </div>
      </div>

      <div id="hud-drawer-host"></div>
      <div id="hud-toast-host"></div>
      <div id="hud-modal-host"></div>
    `;

    this.leftPlayersHost = this.root.querySelector('#hud-left-players')!;
    this.rightPlayersHost = this.root.querySelector('#hud-right-players')!;
    this.logList = this.root.querySelector('#hud-log')!;
    this.actionStatus = this.root.querySelector('#hud-action-status')!;
    this.actionButtons = this.root.querySelector('#hud-action-buttons')!;
    this.modalHost = this.root.querySelector('#hud-modal-host')!;
    this.drawerHost = this.root.querySelector('#hud-drawer-host')!;
    this.toastHost = this.root.querySelector('#hud-toast-host')!;
  }

  showSetupModal(): void {
    const defaultSeed = Math.floor(100000 + Math.random() * 899999);
    const defaultPersonalities: AiPersonalityId[] = ['co_sau', 'co_sau', 'chu_tu', 'anh_bay'];
    const cardsHtml = this.characters
      .map(
        (ch, idx) => `
          <div class="setup-player">
            <img src="${this.avatarUris[idx]}" alt="${escapeHtml(ch.defaultName)}" style="background:${ch.accentColor};" />
            <div class="setup-input-group">
              <label for="player-name-${idx}">Người chơi ${idx + 1} • ${escapeHtml(ch.roleTitle)}</label>
              <input
                class="text-input"
                id="player-name-${idx}"
                type="text"
                maxlength="22"
                value="${escapeHtml(ch.defaultName)}"
              />
              <div class="setup-ai-controls">
                <select class="setup-ai-select" id="player-type-${idx}">
                  <option value="human" ${idx === 0 ? 'selected' : ''}>Người chơi</option>
                  <option value="ai" ${idx > 0 ? 'selected' : ''}>AI (${escapeHtml(defaultPersonalities[idx] === 'co_sau' ? 'Cô Sáu' : defaultPersonalities[idx] === 'chu_tu' ? 'Chú Tư' : 'Anh Bảy')})</option>
                </select>
                <select class="setup-ai-select" id="player-diff-${idx}" ${idx === 0 ? 'disabled' : ''}>
                  <option value="easy">Dễ</option>
                  <option value="normal" selected>Thường</option>
                  <option value="hard">Khó</option>
                </select>
              </div>
            </div>
          </div>
        `,
      )
      .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card wide">
          <h1 class="modal-title">🏙️ Trùm Phố Sài Gòn</h1>
          <p class="modal-subtitle">1 người chơi đấu 3 AI (hoặc tùy chỉnh người / AI)</p>

          <div class="setup-grid">
            ${cardsHtml}
          </div>

          <div class="setup-row">
            <span>Mã ngẫu nhiên (Seed):</span>
            <div style="display:flex; gap:8px; align-items:center;">
              <input class="text-input" id="setup-seed-input" type="number" value="${defaultSeed}" style="width:160px;" />
              <button class="btn btn-sm" id="btn-random-seed" type="button">Đổi seed</button>
            </div>
          </div>

          <div class="modal-actions">
            <button class="btn btn-success btn-lg" id="btn-start-game" type="button">BẮT ĐẦU CHƠI</button>
          </div>
        </div>
      </div>
    `;

    this.characters.forEach((_, idx) => {
      const typeSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-type-${idx}`);
      const diffSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-diff-${idx}`);
      typeSel?.addEventListener('change', () => {
        if (diffSel) diffSel.disabled = typeSel.value !== 'ai';
      });
    });

    const seedInput = this.modalHost.querySelector<HTMLInputElement>('#setup-seed-input')!;
    this.modalHost.querySelector('#btn-random-seed')?.addEventListener('click', () => {
      seedInput.value = String(Math.floor(100000 + Math.random() * 899999));
    });

    this.modalHost.querySelector('#btn-start-game')?.addEventListener('click', () => {
      const names = this.characters.map((ch, idx) => {
        const input = this.modalHost.querySelector<HTMLInputElement>(`#player-name-${idx}`);
        const value = input?.value.trim() ?? '';
        return value || ch.defaultName;
      });
      const slots: AiSlotConfig[] = this.characters.map((_, idx) => {
        const typeSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-type-${idx}`);
        const diffSel = this.modalHost.querySelector<HTMLSelectElement>(`#player-diff-${idx}`);
        return {
          isAi: typeSel?.value === 'ai',
          personality: defaultPersonalities[idx],
          difficulty: (diffSel?.value as AiDifficulty) ?? 'normal',
        };
      });
      const parsedSeed = Number(seedInput.value);
      const seed = Number.isFinite(parsedSeed) ? Math.floor(Math.abs(parsedSeed)) : defaultSeed;
      this.modalHost.innerHTML = '';
      this.lastLogLength = 0;
      this.callbacks.onStartGame({ names, seed, slots });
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
    },
  ): void {
    const decisionPlayerId = getDecisionPlayerId(state);
    const configs = options.playerConfigs ?? [];
    const speechMap = options.aiSpeech ?? {};
    const isAiTurn = decisionPlayerId !== null && Boolean(configs[decisionPlayerId]?.isAi);

    this.renderSideColumns(state, decisionPlayerId, configs, speechMap);
    this.renderLog(state);
    this.renderActionBar(state, decisionPlayerId, options.busy || isAiTurn, options.errorMessage, isAiTurn);
    this.renderCardToast(options.activeCardToastId);
    this.renderTileDrawer(state, decisionPlayerId, options.selectedTileIndex, options.busy || isAiTurn);
    this.renderPhaseModals(state, decisionPlayerId, options.busy || isAiTurn);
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
          <span class="meta-pill">Vòng ${state.round}</span>
          <span class="meta-pill" style="background:#f1f5f9;color:#334155;border-color:#cbd5e1;">Lượt ${state.turn}</span>
        </div>
        <button class="btn btn-sm" id="btn-new-game" type="button">Ván mới</button>
      </div>
    `;

    const rightHeader = `
      <div class="side-header hud-interactive">
        <div class="game-meta-row">
          <span class="bank-pill">🏠 ${state.bank.houses}/${GAME_RULES.bankHouses}</span>
          <span class="bank-pill bank-pill-hotel">🏢 ${state.bank.hotels}/${GAME_RULES.bankHotels}</span>
        </div>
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

    this.leftPlayersHost.querySelector('#btn-new-game')?.addEventListener('click', () => {
      this.callbacks.onNewGameRequest();
    });

    this.root.querySelectorAll<HTMLElement>('[data-prop-tile]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.propTile);
        if (Number.isInteger(idx)) {
          this.callbacks.onSelectTile(idx);
        }
      });
    });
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
    const netWorth = calculateNetWorth(state, player.id);
    const expression: AiExpression = speech?.expression ?? 'neutral';
    const avatarSrc =
      this.expressionAvatarUris[playerId]?.[expression] ?? this.avatarUris[playerId];

    const ownedTiles = BOARD_TILES.filter(
      (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === player.id,
    );

    const badges: string[] = [];
    if (player.bankrupt) {
      badges.push('<span class="player-badge badge-bankrupt">PHÁ SẢN</span>');
    } else if (isActive) {
      badges.push('<span class="player-badge badge-turn">ĐANG TỚI LƯỢT</span>');
    }
    if (slotConfig?.isAi) {
      badges.push(
        `<span class="player-badge badge-ai">AI • ${AI_DIFFICULTIES[slotConfig.difficulty].label}</span>`,
      );
    }
    if (player.inJail && !player.bankrupt) {
      badges.push(
        `<span class="player-badge badge-jail">Kẹt xe ${player.jailTurns}/${GAME_RULES.maxJailTurns}</span>`,
      );
    }
    if (player.jailFreeCards.length > 0 && !player.bankrupt) {
      badges.push(
        `<span class="player-badge badge-card">🎫 ${player.jailFreeCards.length} thẻ thoát kẹt</span>`,
      );
    }

    const chipsHtml =
      ownedTiles.length === 0
        ? '<span class="prop-empty">Chưa sở hữu bất động sản nào</span>'
        : ownedTiles
            .map((t) => {
              const prop = state.properties[t.index];
              const bMark = prop.hasHotel
                ? ' 🏢'
                : prop.houses > 0
                  ? ` ${'🏠'.repeat(prop.houses)}`
                  : '';
              return `
                <button
                  type="button"
                  class="prop-chip ${prop.mortgaged ? 'mortgaged' : ''}"
                  data-prop-tile="${t.index}"
                  title="Bấm để xem ${escapeHtml(t.name)}"
                >
                  <span class="prop-dot" style="background:${getTileColor(t)};"></span>
                  <span>${escapeHtml(t.name)}${bMark}</span>
                </button>
              `;
            })
            .join('');

    const speechHtml = speech?.text
      ? `<div class="ai-speech-bubble">“${escapeHtml(speech.text)}”</div>`
      : '';

    return `
      <div class="player-card hud-interactive ${isActive ? 'active' : ''} ${player.bankrupt ? 'bankrupt' : ''}">
        <div class="player-top">
          <div class="player-avatar" style="border-color:${ch.color};background:${ch.accentColor};">
            <img src="${avatarSrc}" alt="${escapeHtml(player.name)}" />
          </div>
          <div class="player-title-wrap">
            <div class="player-name" style="color:${ch.color};">${escapeHtml(player.name)}</div>
            <div class="player-role">${escapeHtml(ch.roleTitle)} • ${ownedTiles.length} tài sản</div>
            <div>${badges.join(' ')}</div>
          </div>
        </div>
        ${speechHtml}

        <div class="player-stats">
          <div class="stat-box">
            <div class="stat-label">Tiền mặt</div>
            <div class="stat-value cash">${formatMoney(player.cash)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Tổng tài sản</div>
            <div class="stat-value">${formatMoney(netWorth)}</div>
          </div>
        </div>

        <div class="player-location">
          <span>📍 ${escapeHtml(tile.name)}</span>
          <span style="color:#64748b;">Ô #${tile.index}</span>
        </div>

        <div class="prop-chips">${chipsHtml}</div>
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
    this.lastLogLength = state.log.length;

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
    this.logList.scrollTop = this.logList.scrollHeight;
  }

  private renderActionBar(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
    errorMessage: string | null,
    isAiTurn = false,
  ): void {
    const phaseLabels: Record<GameState['phase'], string> = {
      pre_roll: 'Trước khi đổ xúc xắc',
      buy_decision: 'Quyết định mua đất',
      auction: 'Đang đấu giá',
      debt: 'Đang xử lý nợ',
      post_roll: 'Sau khi đi xong',
      trade_response: 'Phản hồi đổi đất',
      game_over: 'Kết thúc ván',
    };

    this.root.querySelector('#hud-phase-label')!.textContent = phaseLabels[state.phase];

    const player =
      decisionPlayerId !== null ? state.players.find((p) => p.id === decisionPlayerId) ?? null : null;
    const playerColor = player ? this.characters[player.id]?.color ?? '#0f172a' : '#0f172a';

    const statusLeft = player
      ? `<span>Lượt của <strong style="color:${playerColor};">${escapeHtml(player.name)}</strong>${isAiTurn ? ' • 🤖 đang suy nghĩ...' : ''}</span>`
      : '<span>Ván đấu đã kết thúc</span>';

    const errorHtml = errorMessage
      ? `<span class="action-error">⚠️ ${escapeHtml(errorMessage)}</span>`
      : '';

    this.actionStatus.innerHTML = statusLeft + errorHtml;

    if (!player || state.phase === 'game_over') {
      this.actionButtons.innerHTML = `
        <button class="btn btn-success" id="btn-bar-new-game" type="button">Chơi ván mới</button>
      `;
      this.actionButtons.querySelector('#btn-bar-new-game')?.addEventListener('click', () => {
        this.callbacks.onNewGameRequest();
      });
      return;
    }

    const disabledAttr = busy ? 'disabled' : '';
    let html = '';

    if (state.phase === 'pre_roll') {
      html += `<button class="btn btn-primary btn-lg" data-act="roll_dice" ${disabledAttr}>🎲 Đổ xúc xắc</button>`;
      if (player.inJail) {
        html += `<button class="btn btn-warning" data-act="pay_jail_bail" ${disabledAttr} ${player.cash < GAME_RULES.jailBail ? 'disabled' : ''}>💸 Trả ${GAME_RULES.jailBail} tr thoát kẹt</button>`;
        if (player.jailFreeCards.length > 0) {
          html += `<button class="btn btn-success" data-act="use_jail_card" ${disabledAttr}>🎫 Dùng thẻ thoát kẹt</button>`;
        }
      }
    } else if (state.phase === 'buy_decision' && state.pendingBuyTileIndex !== null) {
      const tile = getTile(state.pendingBuyTileIndex);
      if (isPurchasableTile(tile)) {
        const canBuy = player.cash >= tile.price;
        html += `<button class="btn btn-success btn-lg" data-act="buy_property" ${disabledAttr} ${!canBuy ? 'disabled' : ''}>🏠 Mua ${escapeHtml(tile.name)} (${tile.price} tr)</button>`;
        html += `<button class="btn btn-warning" data-act="decline_property" ${disabledAttr}>🔨 Bỏ qua (Đấu giá)</button>`;
      }
    } else if (state.phase === 'post_roll') {
      if (state.extraRollEarned) {
        html += `<button class="btn btn-primary btn-lg" data-act="roll_dice" ${disabledAttr}>🎲 Đổ tiếp (Ra đôi!)</button>`;
      } else {
        html += `<button class="btn btn-success btn-lg" data-act="end_turn" ${disabledAttr}>➡️ Kết thúc lượt</button>`;
      }
      html += `<div class="action-subnote">Bấm vào ô đất sở hữu để xây nhà hoặc thế chấp.</div>`;
    } else if (state.phase === 'auction') {
      html += `<div class="action-subnote phase-auction">Đang mở bảng đấu giá ở giữa màn hình...</div>`;
    } else if (state.phase === 'debt') {
      html += `<div class="action-subnote phase-debt">Đang mở bảng xử lý nợ...</div>`;
    } else if (state.phase === 'trade_response' && state.pendingTrade) {
      const offer = state.pendingTrade.offer;
      const fromPlayer = state.players.find((p) => p.id === offer.fromPlayerId);
      const giveNames = offer.offerTileIndices.map((i) => getTile(i).name).join(', ');
      const reqNames = offer.requestTileIndices.map((i) => getTile(i).name).join(', ');
      const summary = `${fromPlayer?.name ?? 'Đối thủ'} đưa [${giveNames || 'không có đất'}${offer.offerCash > 0 ? ` + ${offer.offerCash} tr` : ''}] đổi [${reqNames || 'không có đất'}${offer.requestCash > 0 ? ` + ${offer.requestCash} tr` : ''}]`;
      html += `<div class="action-subnote">${escapeHtml(summary)}</div>`;
      html += `<button class="btn btn-success btn-sm" data-act="accept_trade" ${disabledAttr}>Đồng ý đổi</button>`;
      html += `<button class="btn btn-danger btn-sm" data-act="reject_trade" ${disabledAttr}>Từ chối</button>`;
    }

    this.actionButtons.innerHTML = html;

    this.actionButtons.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act as GameAction['type'];
        if (act === 'use_jail_card') {
          this.callbacks.onAction(player.id, { type: 'use_jail_card' });
        } else if (
          act === 'roll_dice' ||
          act === 'pay_jail_bail' ||
          act === 'buy_property' ||
          act === 'decline_property' ||
          act === 'accept_trade' ||
          act === 'reject_trade' ||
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

    this.toastHost.innerHTML = `
      <div
        class="card-toast hud-interactive ${isFate ? 'fate' : ''}"
        style="left:${CARD_SLOT_RECT.x}px;top:${CARD_SLOT_RECT.y}px;width:${CARD_SLOT_RECT.w}px;height:${CARD_SLOT_RECT.h}px;"
      >
        <div class="card-toast-head">
          <span class="card-toast-badge">${isFate ? '🎴' : '❓'} ${deckLabel}</span>
          <button class="btn btn-sm card-toast-close" id="btn-dismiss-card" type="button">Đóng</button>
        </div>
        <div class="card-toast-title">${escapeHtml(card.title)}</div>
        <div class="card-toast-desc">${escapeHtml(card.description)}</div>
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
      state.phase === 'auction' ||
      state.phase === 'debt' ||
      state.phase === 'game_over'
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
          <span>${prop?.mortgaged ? '🔴 Đang thế chấp' : prop?.hasHotel ? '🏢 1 cao ốc' : `🏠 ${prop?.houses ?? 0} nhà`}</span>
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
        <div style="font-weight:700;">Chủ sở hữu: ${owner ? escapeHtml(owner.name) : 'Ngân hàng'} ${prop?.mortgaged ? '• 🔴 Đang thế chấp' : ''}</div>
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
        <div style="font-weight:700;">Chủ sở hữu: ${owner ? escapeHtml(owner.name) : 'Ngân hàng'} ${prop?.mortgaged ? '• 🔴 Đang thế chấp' : ''}</div>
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
      if (isPropertyTile(tile)) {
        const buildCheck = canBuildOnTile(state, decisionPlayerId, tile.index);
        if (buildCheck.ok) {
          const label = prop.houses >= GAME_RULES.maxHousesPerProperty ? 'Nâng cao ốc' : 'Xây +1 nhà';
          btns.push(
            `<button class="btn btn-success btn-sm" data-tile-act="build_house">${label} (-${tile.housePrice} tr)</button>`,
          );
        }
        const sellCheck = canSellBuildingOnTile(state, decisionPlayerId, tile.index);
        if (sellCheck.ok) {
          const refund = getSellBuildingRefund(tile.index);
          btns.push(
            `<button class="btn btn-warning btn-sm" data-tile-act="sell_building">Bán nhà (+${refund} tr)</button>`,
          );
        }
      }
      if (!prop.mortgaged && canMortgageTile(state, decisionPlayerId, tile.index).ok) {
        btns.push(
          `<button class="btn btn-danger btn-sm" data-tile-act="mortgage_property">Thế chấp (+${getMortgageValue(tile.index)} tr)</button>`,
        );
      }
      if (prop.mortgaged && canUnmortgageTile(state, decisionPlayerId, tile.index).ok) {
        btns.push(
          `<button class="btn btn-primary btn-sm" data-tile-act="unmortgage_property">Chuộc (-${getUnmortgageCost(tile.index)} tr)</button>`,
        );
      }
      if (btns.length > 0) {
        manageHtml = `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">${btns.join('')}</div>`;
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

  private renderPhaseModals(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
  ): void {
    if (state.phase === 'auction' && state.pendingAuction) {
      this.renderAuctionModal(state, decisionPlayerId, busy);
      return;
    }

    if (state.phase === 'debt' && state.pendingDebts.length > 0) {
      this.renderDebtModal(state, decisionPlayerId, busy);
      return;
    }

    if (state.phase === 'game_over') {
      this.renderGameOverModal(state);
      return;
    }

    this.customBidAmount = null;
    this.modalHost.innerHTML = '';
  }

  private renderAuctionModal(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
  ): void {
    const auction = state.pendingAuction!;
    const tile = getTile(auction.tileIndex);
    const bidder =
      decisionPlayerId !== null ? state.players.find((p) => p.id === decisionPlayerId) ?? null : null;
    const leader =
      auction.highestBidderId !== null
        ? state.players.find((p) => p.id === auction.highestBidderId) ?? null
        : null;
    const minBid = auction.highestBid + GAME_RULES.auctionMinIncrement;
    const bidValue =
      this.customBidAmount !== null && this.customBidAmount >= minBid
        ? this.customBidAmount
        : minBid;

    const bidderColor = bidder ? this.characters[bidder.id]?.color ?? '#0f172a' : '#0f172a';
    const disabled = busy || !bidder || bidder.cash < minBid;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card">
          <h2 class="modal-title">🔨 Đấu giá: ${escapeHtml(tile.name)}</h2>
          <p class="modal-subtitle">
            Giá cao nhất: <strong>${auction.highestBid} tr</strong>
            ${leader ? `(${escapeHtml(leader.name)})` : '(Chưa có ai trả giá)'}
          </p>

          <div style="text-align:center;font-size:20px;font-weight:800;">
            Lượt trả giá: <span style="color:${bidderColor};">${bidder ? escapeHtml(bidder.name) : ''}</span>
            <div style="font-size:15px;color:#475569;margin-top:4px;">
              Tiền mặt hiện có: <strong>${bidder ? formatMoney(bidder.cash) : '0 tr'}</strong> • Tối thiểu: <strong>${minBid} tr</strong>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:center;gap:10px;">
            <input
              id="auction-bid-input"
              class="text-input"
              type="number"
              min="${minBid}"
              max="${bidder?.cash ?? minBid}"
              value="${bidValue}"
              style="width:150px;text-align:center;font-size:22px;"
            />
            <button class="btn btn-sm" data-add="10" type="button">+10</button>
            <button class="btn btn-sm" data-add="50" type="button">+50</button>
            <button class="btn btn-sm" data-add="100" type="button">+100</button>
          </div>

          <div class="modal-actions">
            <button class="btn btn-success btn-lg" id="btn-place-bid" type="button" ${disabled ? 'disabled' : ''}>Trả giá</button>
            <button class="btn btn-danger btn-lg" id="btn-pass-bid" type="button" ${busy ? 'disabled' : ''}>Bỏ lượt</button>
          </div>
        </div>
      </div>
    `;

    const input = this.modalHost.querySelector<HTMLInputElement>('#auction-bid-input')!;
    input.addEventListener('input', () => {
      const val = Number(input.value);
      if (Number.isFinite(val)) this.customBidAmount = Math.floor(val);
    });

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const add = Number(btn.dataset.add);
        const next = Math.min(bidder?.cash ?? minBid, Math.max(minBid, Number(input.value || minBid) + add));
        input.value = String(next);
        this.customBidAmount = next;
      });
    });

    this.modalHost.querySelector('#btn-place-bid')?.addEventListener('click', () => {
      if (!bidder) return;
      const amount = Math.floor(Number(input.value));
      this.customBidAmount = null;
      this.callbacks.onAction(bidder.id, { type: 'place_bid', amount });
    });

    this.modalHost.querySelector('#btn-pass-bid')?.addEventListener('click', () => {
      if (!bidder) return;
      this.customBidAmount = null;
      this.callbacks.onAction(bidder.id, { type: 'pass_bid' });
    });
  }

  private renderDebtModal(
    state: GameState,
    decisionPlayerId: number | null,
    busy: boolean,
  ): void {
    const debt = state.pendingDebts[0];
    const debtor = state.players.find((p) => p.id === debt.debtorId);
    if (!debtor || decisionPlayerId !== debtor.id) return;

    const creditor =
      debt.creditorId !== null ? state.players.find((p) => p.id === debt.creditorId) ?? null : null;
    const canPay = debtor.cash >= debt.amount;

    const owned = BOARD_TILES.filter(
      (t) => isPurchasableTile(t) && state.properties[t.index]?.ownerId === debtor.id,
    );

    const assetsHtml = owned
      .map((t) => {
        const prop = state.properties[t.index];
        const canSell = isPropertyTile(t) && canSellBuildingOnTile(state, debtor.id, t.index).ok;
        const canMort = canMortgageTile(state, debtor.id, t.index).ok;
        if (!canSell && !canMort) return '';
        return `
          <div class="debt-asset-row">
            <span>${escapeHtml(t.name)} ${prop.hasHotel ? '(Cao ốc)' : prop.houses > 0 ? `(${prop.houses} nhà)` : ''}</span>
            <div style="display:flex;gap:6px;">
              ${canSell ? `<button class="btn btn-warning btn-sm" data-debt-sell="${t.index}">Bán nhà (+${getSellBuildingRefund(t.index)} tr)</button>` : ''}
              ${canMort ? `<button class="btn btn-danger btn-sm" data-debt-mort="${t.index}">Thế chấp (+${getMortgageValue(t.index)} tr)</button>` : ''}
            </div>
          </div>
        `;
      })
      .filter(Boolean)
      .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card">
          <h2 class="modal-title" style="color:#b91c1c;">⚠️ Thiếu tiền trả nợ</h2>
          <p class="modal-subtitle">
            <strong>${escapeHtml(debtor.name)}</strong> cần trả <strong>${debt.amount} tr</strong>
            cho <strong>${creditor ? escapeHtml(creditor.name) : 'Ngân hàng'}</strong> (${escapeHtml(debt.reason)})
          </p>
          <div style="text-align:center;font-size:19px;font-weight:800;">
            Tiền mặt hiện có: <span style="color:${canPay ? '#15803d' : '#dc2626'};">${formatMoney(debtor.cash)}</span>
          </div>

          ${assetsHtml ? `<div class="debt-assets-list">${assetsHtml}</div>` : '<div style="text-align:center;color:#64748b;font-weight:700;">Không còn nhà hoặc đất chưa thế chấp để bán.</div>'}

          <div class="modal-actions">
            <button class="btn btn-success btn-lg" id="btn-pay-debt" type="button" ${busy || !canPay ? 'disabled' : ''}>Trả nợ ${debt.amount} tr</button>
            <button class="btn btn-danger" id="btn-bankrupt" type="button" ${busy ? 'disabled' : ''}>Tuyên bố phá sản</button>
          </div>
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

    this.modalHost.querySelector('#btn-pay-debt')?.addEventListener('click', () => {
      this.callbacks.onAction(debtor.id, { type: 'pay_debt' });
    });

    this.modalHost.querySelector('#btn-bankrupt')?.addEventListener('click', () => {
      this.callbacks.onAction(debtor.id, { type: 'declare_bankruptcy' });
    });
  }

  private renderGameOverModal(state: GameState): void {
    const ranked = [...state.players].sort((a, b) => {
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id);
    });
    const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];

    this.modalHost.innerHTML = `
      <div class="modal-backdrop hud-interactive">
        <div class="modal-card">
          <h2 class="modal-title">🏆 ${escapeHtml(winner.name)} chiến thắng!</h2>
          <p class="modal-subtitle">Trở thành Trùm Phố Sài Gòn sau ${state.round} vòng (${state.turn} lượt)</p>

          <div class="ranking-list">
            ${ranked
              .map(
                (p, idx) => `
                  <div class="ranking-row ${p.id === winner.id ? 'winner' : ''}">
                    <span>#${idx + 1} • ${escapeHtml(p.name)} ${p.bankrupt ? '(Phá sản)' : ''}</span>
                    <span>${formatMoney(calculateNetWorth(state, p.id))}</span>
                  </div>
                `,
              )
              .join('')}
          </div>

          <div class="modal-actions">
            <button class="btn btn-success btn-lg" id="btn-gameover-new" type="button">Chơi ván mới</button>
          </div>
        </div>
      </div>
    `;

    this.modalHost.querySelector('#btn-gameover-new')?.addEventListener('click', () => {
      this.callbacks.onNewGameRequest();
    });
  }
}
